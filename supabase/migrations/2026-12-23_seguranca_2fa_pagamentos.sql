-- =====================================================================
-- AURA 2.3.0 — verificação em duas etapas e pagamentos atômicos e assíncronos (15/12/2026)
-- Não apaga tabela nem linha. Pode rodar de novo sem problema (idempotente).
-- Rodar no Supabase: SQL Editor → colar tudo → Run, DEPOIS de todas as migrações anteriores.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Verificação em duas etapas valendo também no banco
--    A sessão traz o nível em que a pessoa entrou (aal1 = só e-mail/Google; aal2 = com o código do app).
--    Quem ligou a segunda etapa só lê e grava os próprios dados com uma sessão aal2. Sem isto, uma sessão roubada
--    antes do código ainda conversaria direto com a API do Supabase, sem passar pelas telas da Aura.
-- ---------------------------------------------------------------------
create or replace function public.segundo_fator_ok()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select auth.jwt()) ->> 'aal', 'aal1') = 'aal2'
      or not exists (select 1 from auth.mfa_factors f where f.user_id = (select auth.uid()) and f.status::text = 'verified');
$$;
revoke execute on function public.segundo_fator_ok() from public;
grant execute on function public.segundo_fator_ok() to anon, authenticated, service_role;

-- Regra restritiva (soma às que já existem, nunca afrouxa) em toda tabela de "public" com RLS.
do $$
declare t record;
begin
  for t in
    select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind in ('r', 'p') and c.relrowsecurity
  loop
    execute format('drop policy if exists "exige_segundo_fator" on public.%I', t.relname);
    execute format(
      'create policy "exige_segundo_fator" on public.%I as restrictive for all to authenticated
         using ((select public.segundo_fator_ok())) with check ((select public.segundo_fator_ok()))', t.relname);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 2. Códigos de recuperação (celular perdido). Só o resumo (SHA-256) fica guardado; cada um vale uma vez.
-- ---------------------------------------------------------------------
create table if not exists public.codigos_recuperacao (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  resumo text not null check (char_length(resumo) = 64),
  usado_em timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, resumo)
);
alter table public.codigos_recuperacao enable row level security;
revoke all on public.codigos_recuperacao from anon, authenticated;

-- Troca a lista inteira de uma vez: ou valem os novos, ou continuam os antigos.
create or replace function public.trocar_codigos_recuperacao(p_user uuid, p_resumos text[])
returns integer language plpgsql security definer set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtext('recuperacao:' || p_user::text));
  delete from public.codigos_recuperacao where user_id = p_user;
  insert into public.codigos_recuperacao (user_id, resumo) select p_user, unnest(p_resumos);
  return coalesce(array_length(p_resumos, 1), 0);
end;
$$;

-- Gasta um código. Dois pedidos ao mesmo tempo com o mesmo código: só um recebe true.
create or replace function public.usar_codigo_recuperacao(p_user uuid, p_resumo text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  update public.codigos_recuperacao set usado_em = now() where user_id = p_user and resumo = p_resumo and usado_em is null;
  return found;
end;
$$;

-- ---------------------------------------------------------------------
-- 3. Fila dos pagamentos: o aviso do Mercado Pago é gravado e respondido na hora; o trabalho vem depois, com novas tentativas.
--    A mesma fila guarda o que precisa ser feito FORA do banco depois da gravação (cancelar uma assinatura antiga no MP).
-- ---------------------------------------------------------------------
create table if not exists public.fila_pagamentos (
  id bigint generated always as identity primary key,
  tipo text not null check (tipo in ('payment','subscription_preapproval','subscription_authorized_payment','cancelar_assinatura')),
  ref_id text not null check (char_length(ref_id) <= 64),
  estado text not null default 'pendente' check (estado in ('pendente','processando','feito','falhou')),
  tentativas integer not null default 0,
  proxima_em timestamptz not null default now(),
  trava_ate timestamptz,
  erro text check (char_length(erro) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Avisos iguais ainda na espera viram um só (o processamento sempre relê o estado atual no MP).
create unique index if not exists fila_pagamentos_pendente_idx on public.fila_pagamentos (tipo, ref_id) where estado = 'pendente';
create index if not exists fila_pagamentos_vez_idx on public.fila_pagamentos (proxima_em) where estado in ('pendente', 'processando');
alter table public.fila_pagamentos enable row level security;
revoke all on public.fila_pagamentos from anon, authenticated;

create or replace function public.enfileirar_pagamento(p_tipo text, p_ref text)
returns void language sql security definer set search_path = public as $$
  insert into public.fila_pagamentos (tipo, ref_id) values (p_tipo, p_ref)
  on conflict (tipo, ref_id) where estado = 'pendente' do update set proxima_em = now(), updated_at = now();
$$;

-- Pega o próximo da fila. "skip locked": dois servidores nunca pegam o mesmo. Quem pegou e caiu perde a vez em 2 minutos.
create or replace function public.pegar_pagamento()
returns setof public.fila_pagamentos language plpgsql security definer set search_path = public as $$
begin
  return query
  update public.fila_pagamentos f
     set estado = 'processando', tentativas = f.tentativas + 1, trava_ate = now() + interval '2 minutes', updated_at = now()
   where f.id = (
     select q.id from public.fila_pagamentos q
      where (q.estado = 'pendente' and q.proxima_em <= now()) or (q.estado = 'processando' and q.trava_ate < now())
      order by q.proxima_em, q.id
      limit 1 for update skip locked)
  returning f.*;
end;
$$;

-- Fecha uma tentativa. Deu certo: feito. Falhou: volta para a fila com espera crescente (5 s, 10 s, 20 s ... até 6 h);
-- depois de 14 tentativas (uns 2 dias) fica como "falhou", para alguém olhar. Devolve o estado final.
-- p_tentativa: se outro servidor já retomou esta linha (a trava venceu), quem demorou não mexe mais nela.
create or replace function public.fechar_pagamento(p_id bigint, p_tentativa integer, p_ok boolean, p_erro text default null)
returns text language plpgsql security definer set search_path = public as $$
declare
  f public.fila_pagamentos;
  v_estado text;
begin
  select * into f from public.fila_pagamentos where id = p_id for update;
  if not found or f.estado <> 'processando' or f.tentativas <> p_tentativa then return 'perdeu_a_vez'; end if;
  if p_ok then
    v_estado := 'feito';
  elsif exists (select 1 from public.fila_pagamentos q where q.tipo = f.tipo and q.ref_id = f.ref_id and q.estado = 'pendente') then
    v_estado := 'feito'; -- chegou um aviso mais novo do mesmo item: ele assume
  elsif f.tentativas >= 14 then
    v_estado := 'falhou';
  else
    v_estado := 'pendente';
  end if;
  update public.fila_pagamentos
     set estado = v_estado, erro = left(p_erro, 300), trava_ate = null, updated_at = now(),
         proxima_em = case when v_estado = 'pendente' then now() + least(interval '6 hours', interval '5 seconds' * power(2, f.tentativas - 1)) else proxima_em end
   where id = p_id;
  return v_estado;
end;
$$;

-- ---------------------------------------------------------------------
-- 4. Aplicar um pagamento ou uma assinatura numa transação só: plano, créditos, equipe, pacote, bônus de indicação,
--    registro do pagamento e as tarefas que sobram para depois. Ou entra tudo, ou não entra nada.
--    O servidor calcula (lib/pagamentos.ts) a partir do que leu e manda "base" (a versão das linhas que leu): se alguém
--    mudou a conta nesse meio-tempo, devolve 'conflito', nada é gravado e o servidor refaz a conta.
--    Respostas: 'aplicado' | 'repetido' | 'conflito'.
-- ---------------------------------------------------------------------
create or replace function public.aplicar_pagamento(p jsonb)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := (p ->> 'user')::uuid;
  v_pg jsonb := p -> 'pagamento';
  v_chat public.subscriptions;
  v_studio public.studio_assinaturas;
  v_equipe uuid;
  v_indicador uuid;
  v_premiou boolean := false;
  c jsonb;
begin
  -- Uma mudança por conta de cada vez (a mesma trava dos débitos de créditos do Studio).
  perform pg_advisory_xact_lock(hashtext('studio:' || v_user::text));

  if v_pg is not null and exists (select 1 from public.pagamentos_mp where payment_id = v_pg ->> 'id' and status = v_pg ->> 'status') then
    return 'repetido';
  end if;

  insert into public.subscriptions (user_id) values (v_user) on conflict (user_id) do nothing;
  select * into v_chat from public.subscriptions where user_id = v_user for update;
  select * into v_studio from public.studio_assinaturas where user_id = v_user for update;
  if p ? 'base' then
    if (p #>> '{base,chat}') is not null and v_chat.updated_at is distinct from (p #>> '{base,chat}')::timestamptz then return 'conflito'; end if;
    if v_studio.updated_at is distinct from (p #>> '{base,studio}')::timestamptz then return 'conflito'; end if;
  end if;

  -- Plano do chat: só os campos que vieram mudam.
  if p -> 'chat' is not null then
    v_chat := jsonb_populate_record(v_chat, p -> 'chat');
    update public.subscriptions set
      plan = v_chat.plan, status = v_chat.status, provider = v_chat.provider, provider_customer_id = v_chat.provider_customer_id,
      provider_subscription_id = v_chat.provider_subscription_id, current_period_end = v_chat.current_period_end,
      proxima_recarga = v_chat.proxima_recarga, ultimo_pagamento_id = v_chat.ultimo_pagamento_id, updated_at = clock_timestamp()
    where user_id = v_user;
  end if;

  -- Assinatura do Studio (planos antigos e combinado).
  if p -> 'studio' is not null then
    insert into public.studio_assinaturas (user_id, plano) values (v_user, p #>> '{studio,plano}') on conflict (user_id) do nothing;
    select * into v_studio from public.studio_assinaturas where user_id = v_user for update;
    v_studio := jsonb_populate_record(v_studio, p -> 'studio');
    update public.studio_assinaturas set
      plano = v_studio.plano, status = v_studio.status, ciclo = v_studio.ciclo, combo = v_studio.combo,
      provider_subscription_id = v_studio.provider_subscription_id, current_period_end = v_studio.current_period_end,
      proxima_recarga = v_studio.proxima_recarga, ultimo_pagamento_id = v_studio.ultimo_pagamento_id, updated_at = clock_timestamp()
    where user_id = v_user;
  end if;

  -- Créditos do Studio: "ref" único, então o mesmo crédito nunca entra duas vezes.
  if p -> 'credito' is not null then
    c := p -> 'credito';
    insert into public.studio_creditos (user_id, delta, motivo, ref, valor_centavos, expira_em)
    values (v_user, (c ->> 'delta')::integer, c ->> 'motivo', c ->> 'ref', (c ->> 'valor_centavos')::integer, (c ->> 'expira_em')::timestamptz)
    on conflict (ref) do nothing;
  end if;

  -- Business: equipe com os lugares comprados e o gestor como membro ativo.
  if p -> 'equipe' is not null then
    insert into public.equipes (dono, assentos) values (v_user, (p #>> '{equipe,assentos}')::integer)
    on conflict (dono) do update set assentos = excluded.assentos returning id into v_equipe;
    if coalesce(p #>> '{equipe,email}', '') <> '' then
      insert into public.equipe_membros (equipe_id, user_id, email, papel, status) values (v_equipe, v_user, p #>> '{equipe,email}', 'gestor', 'ativo')
      on conflict (equipe_id, email) do update set user_id = excluded.user_id, papel = 'gestor', status = 'ativo';
    end if;
  end if;

  -- Pacote de mensagens extras.
  if p -> 'pacote' is not null then
    insert into public.pacotes_extras (user_id, payment_id, usd, mes)
    values (v_user, v_pg ->> 'id', (p #>> '{pacote,usd}')::numeric, (p #>> '{pacote,mes}')::date) on conflict (payment_id) do nothing;
  end if;

  -- Indique e ganhe: a marca "indicacao_paga" e os dois bônus entram juntos, uma vez só.
  if p -> 'indicacao' is not null then
    update public.studio_perfil set indicacao_paga = true
     where user_id = v_user and not indicacao_paga and indicado_por = (p #>> '{indicacao,quem}')::uuid
    returning indicado_por into v_indicador;
    if v_indicador is not null and (p #>> '{indicacao,vale}')::boolean then
      insert into public.studio_creditos (user_id, delta, motivo, ref) values
        (v_user, (p #>> '{indicacao,creditos}')::integer, 'indicacao', 'indicacao:' || v_user || ':indicado'),
        (v_indicador, (p #>> '{indicacao,creditos}')::integer, 'indicacao', 'indicacao:' || v_user || ':quem-indicou')
      on conflict (ref) do nothing;
      v_premiou := true;
    end if;
  end if;

  -- Assinatura no cartão (preapproval) como está no MP.
  if p -> 'assinatura' is not null then
    insert into public.assinaturas_mp (preapproval_id, user_id, produto, status, updated_at)
    values (p #>> '{assinatura,id}', v_user, p #>> '{assinatura,produto}', p #>> '{assinatura,status}', now())
    on conflict (preapproval_id) do update set status = excluded.status, updated_at = now();
  end if;

  -- O que falta fazer fora do banco (cancelar no MP a assinatura que foi trocada): entra na fila na mesma transação.
  for c in select * from jsonb_array_elements(coalesce(p -> 'cancelar', '[]'::jsonb)) loop
    perform public.enfileirar_pagamento('cancelar_assinatura', c #>> '{}');
  end loop;

  if v_pg is not null then
    insert into public.pagamentos_mp (payment_id, status, user_id, produto, payer_id, premiou_indicacao)
    values (v_pg ->> 'id', v_pg ->> 'status', v_user, v_pg ->> 'produto', v_pg ->> 'payer', v_premiou);
  end if;
  return 'aplicado';
end;
$$;

-- ---------------------------------------------------------------------
-- 5. Estorno, contestação no cartão ou cancelamento depois de aprovado: desfaz tudo o que o pagamento deu, numa transação só.
--    Respostas: 'desfeito' | 'repetido' | 'nada' (Pix vencido: nunca chegou a ser aprovado).
-- ---------------------------------------------------------------------
create or replace function public.estornar_pagamento(p_user uuid, p_payment text, p_status text, p_produto text, p_payer text)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_premiou boolean;
  v_aprovado boolean;
  v_sub text;
begin
  perform pg_advisory_xact_lock(hashtext('studio:' || p_user::text));
  if exists (select 1 from public.pagamentos_mp where payment_id = p_payment and status = p_status) then return 'repetido'; end if;
  select premiou_indicacao into v_premiou from public.pagamentos_mp where payment_id = p_payment and status = 'approved';
  v_aprovado := found;
  if p_status = 'cancelled' and not v_aprovado then return 'nada'; end if;

  -- Créditos: tira exatamente o que este pagamento deu (o saldo pode ficar negativo).
  insert into public.studio_creditos (user_id, delta, motivo, ref, valor_centavos)
  select user_id, -delta, 'ajuste', 'estorno:mp:' || p_payment, -nullif(valor_centavos, 0)
    from public.studio_creditos where ref = 'mp:' || p_payment and delta > 0
  on conflict (ref) do nothing;

  -- Bônus de indicação pago por este pagamento: sai dos dois lados.
  if coalesce(v_premiou, false) then
    insert into public.studio_creditos (user_id, delta, motivo, ref)
    select user_id, -delta, 'ajuste', 'estorno:mp:' || p_payment || ':' || split_part(ref, ':', 3)
      from public.studio_creditos where ref in ('indicacao:' || p_user || ':indicado', 'indicacao:' || p_user || ':quem-indicou') and delta > 0
    on conflict (ref) do nothing;
  end if;

  -- Planos: só caem se foi este pagamento que os ativou. Contestação no cartão também cancela a assinatura no MP (pela fila).
  for v_sub in
    update public.subscriptions set plan = 'free', status = p_status, updated_at = clock_timestamp()
     where user_id = p_user and ultimo_pagamento_id = p_payment returning provider_subscription_id
  loop
    if v_sub is not null and p_status = 'charged_back' then perform public.enfileirar_pagamento('cancelar_assinatura', v_sub); end if;
  end loop;
  for v_sub in
    update public.studio_assinaturas set status = p_status, updated_at = clock_timestamp()
     where user_id = p_user and ultimo_pagamento_id = p_payment returning provider_subscription_id
  loop
    if v_sub is not null and p_status = 'charged_back' then perform public.enfileirar_pagamento('cancelar_assinatura', v_sub); end if;
  end loop;
  delete from public.pacotes_extras where payment_id = p_payment;

  insert into public.pagamentos_mp (payment_id, status, user_id, produto, payer_id) values (p_payment, p_status, p_user, p_produto, p_payer);
  return 'desfeito';
end;
$$;

-- ---------------------------------------------------------------------
-- 6. Recarga mensal do plano anual: o crédito e a data da próxima recarga mudam juntos (ou nenhum dos dois).
-- ---------------------------------------------------------------------
create or replace function public.entregar_recarga(p_user uuid, p_onde text, p_marcada timestamptz, p_creditos integer, p_ref text, p_expira timestamptz)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtext('studio:' || p_user::text));
  if p_onde = 'chat' then
    update public.subscriptions set proxima_recarga = p_marcada + interval '1 month', updated_at = clock_timestamp()
     where user_id = p_user and proxima_recarga = p_marcada and status = 'active';
  elsif p_onde = 'studio' then
    update public.studio_assinaturas set proxima_recarga = p_marcada + interval '1 month', updated_at = clock_timestamp()
     where user_id = p_user and proxima_recarga = p_marcada and status = 'active';
  else
    raise exception 'onde invalido';
  end if;
  if not found then return false; end if;
  insert into public.studio_creditos (user_id, delta, motivo, ref, expira_em) values (p_user, p_creditos, 'plano', p_ref, p_expira)
  on conflict (ref) do nothing;
  return true;
end;
$$;

-- ---------------------------------------------------------------------
-- 7. Vídeo que falhou: marcar o erro e devolver os créditos na mesma transação.
--    p_status_url preenchido: só vale se o trabalho ainda for o mesmo (outra chamada pode já ter seguido em frente).
-- ---------------------------------------------------------------------
create or replace function public.falhar_video(p_id uuid, p_user uuid, p_erro text, p_status_url text default null)
returns boolean language plpgsql security definer set search_path = public as $$
declare v record;
begin
  update public.studio_videos set status = 'erro', erro = left(p_erro, 200), updated_at = now()
   where id = p_id and user_id = p_user and (p_status_url is null or (status in ('fila', 'gerando') and status_url = p_status_url))
  returning creditos, projeto_id into v;
  if not found then return false; end if;
  if v.creditos > 0 and v.projeto_id is null then -- no vídeo completo, quem devolve é o projeto
    insert into public.studio_creditos (user_id, delta, motivo, ref) values (p_user, v.creditos, 'devolucao', 'devolucao:' || p_id)
    on conflict (ref) do nothing;
  end if;
  return true;
end;
$$;

-- Débito com confirmação de entrega: o débito nasce "a confirmar" e o servidor confirma quando o trabalho foi criado.
-- Se o servidor cair no meio, o débito fica sem confirmação e a rotina diária devolve os créditos. Não dá para usar
-- "o vídeo não existe" como sinal: a pessoa pode apagar um vídeo pronto, e isso não devolve créditos.
alter table public.studio_creditos add column if not exists a_confirmar boolean not null default false;
create index if not exists studio_creditos_a_confirmar_idx on public.studio_creditos (created_at) where a_confirmar;

create or replace function public.gastar_creditos_studio(p_user uuid, p_qtd integer, p_ref text)
returns integer language plpgsql security definer set search_path = public as $$
declare saldo integer;
begin
  if p_qtd <= 0 then raise exception 'quantidade invalida'; end if;
  perform pg_advisory_xact_lock(hashtext('studio:' || p_user::text));
  select coalesce(sum(delta), 0) into saldo from public.studio_creditos where user_id = p_user;
  if saldo < p_qtd then return -1; end if;
  insert into public.studio_creditos (user_id, delta, motivo, ref, a_confirmar) values (p_user, -p_qtd, 'video', p_ref, true);
  return saldo - p_qtd;
end;
$$;

-- Devolve os débitos que passaram de 1 hora sem confirmação (nenhum pedido dura mais que 2 minutos). Roda na rotina diária.
create or replace function public.devolver_debitos_sem_entrega()
returns integer language plpgsql security definer set search_path = public as $$
declare
  d record;
  n integer := 0;
begin
  for d in
    select id, user_id, delta, ref from public.studio_creditos
     where a_confirmar and created_at < now() - interval '1 hour' order by id for update skip locked
  loop
    -- O trabalho existe e só faltou confirmar: foi entregue.
    if not (exists (select 1 from public.studio_videos v where 'video:' || v.id = d.ref or 'comparar:' || v.grupo = d.ref)
         or exists (select 1 from public.studio_projetos q where 'projeto:' || q.id = d.ref)
         or exists (select 1 from public.studio_imagens i where 'imagem:' || i.id = d.ref)
         or exists (select 1 from public.studio_creditos c where c.ref = 'devolucao:' || d.ref)) then
      insert into public.studio_creditos (user_id, delta, motivo, ref) values (d.user_id, -d.delta, 'devolucao', 'devolucao:' || d.ref)
      on conflict (ref) do nothing;
      n := n + 1;
    end if;
    update public.studio_creditos set a_confirmar = false where id = d.id;
  end loop;
  return n;
end;
$$;

-- ---------------------------------------------------------------------
-- 8. Nenhuma destas funções pode ser chamada pelo navegador: só pelo servidor (chave de serviço).
-- ---------------------------------------------------------------------
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as assinatura from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname in ('trocar_codigos_recuperacao','usar_codigo_recuperacao','enfileirar_pagamento','pegar_pagamento',
       'fechar_pagamento','aplicar_pagamento','estornar_pagamento','entregar_recarga','falhar_video','gastar_creditos_studio','devolver_debitos_sem_entrega')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.assinatura);
    execute format('grant execute on function %s to service_role', f.assinatura);
  end loop;
end $$;
