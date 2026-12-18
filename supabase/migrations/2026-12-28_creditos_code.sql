-- Aura 2.10.0: créditos só para o Aura Code (como os créditos do Lovable).
-- 1 crédito = US$ 0,02 de custo de IA (lib/precos.ts → CREDITO_CODE). Pacotes avulsos, não vencem.
-- O Code usa primeiro a cota do plano; quando ela acaba (ou no grátis, ou se a pessoa escolher), usa estes créditos.

create table if not exists public.code_creditos (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  delta integer not null check (delta <> 0),
  motivo text not null check (motivo in ('pacote','uso','devolucao','ajuste','estorno')),
  ref text not null unique,                    -- "mp:<pagamento>", "uso:<pedido>", "acerto:<pedido>", "estorno:mp:<pagamento>"
  valor_centavos integer,                      -- preço pago (pacote) ou devolvido (estorno)
  custo_usd numeric(10,5),                     -- custo real de IA do pedido (acerto)
  created_at timestamptz not null default now()
);
create index if not exists code_creditos_user_idx on public.code_creditos (user_id, created_at desc);
alter table public.code_creditos enable row level security;
drop policy if exists "code_creditos_select_own" on public.code_creditos;
create policy "code_creditos_select_own" on public.code_creditos for select using (auth.uid() = user_id);
revoke insert, update, delete on public.code_creditos from anon, authenticated; -- só o servidor grava

-- Saldo.
create or replace function public.saldo_code(p_user uuid)
returns integer language sql stable security definer set search_path = public as $$
  select coalesce(sum(delta), 0)::integer from public.code_creditos where user_id = p_user;
$$;

-- Reserva antes do pedido: trava a conta, confere o saldo e debita. Devolve o saldo depois, ou -1 se não havia o bastante.
create or replace function public.reservar_creditos_code(p_user uuid, p_qtd integer, p_ref text)
returns integer language plpgsql security definer set search_path = public as $$
declare saldo integer;
begin
  if p_qtd <= 0 then raise exception 'quantidade invalida'; end if;
  perform pg_advisory_xact_lock(hashtext('code:' || p_user::text));
  select coalesce(sum(delta), 0) into saldo from public.code_creditos where user_id = p_user;
  if saldo < p_qtd then return -1; end if;
  insert into public.code_creditos (user_id, delta, motivo, ref) values (p_user, -p_qtd, 'uso', p_ref);
  return saldo - p_qtd;
end;
$$;

-- Acerto depois do pedido: diferença entre o custo real e a reserva. Sobra volta; falta só sai até o saldo (nunca negativo).
create or replace function public.acertar_creditos_code(p_user uuid, p_ref text, p_diferenca integer, p_custo numeric)
returns integer language plpgsql security definer set search_path = public as $$
declare saldo integer; d integer := p_diferenca;
begin
  perform pg_advisory_xact_lock(hashtext('code:' || p_user::text));
  select coalesce(sum(delta), 0) into saldo from public.code_creditos where user_id = p_user;
  if d > 0 then d := least(d, greatest(saldo, 0)); end if; -- d > 0 = falta cobrar
  if d <> 0 then
    insert into public.code_creditos (user_id, delta, motivo, ref, custo_usd)
    values (p_user, -d, case when d < 0 then 'devolucao' else 'uso' end, p_ref, p_custo)
    on conflict (ref) do nothing;
  end if;
  return saldo - d;
end;
$$;

do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as assinatura from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname in ('saldo_code','reservar_creditos_code','acertar_creditos_code')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.assinatura);
    execute format('grant execute on function %s to service_role', f.assinatura);
  end loop;
end $$;

-- As duas funções de pagamento (última versão, da 2026-12-24), agora também com os créditos do Code.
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

  -- Créditos do Aura Code (pacote avulso): "mp:<id>" único, nunca entra duas vezes.
  if p -> 'code' is not null then
    insert into public.code_creditos (user_id, delta, motivo, ref, valor_centavos)
    values (v_user, (p #>> '{code,creditos}')::integer, 'pacote', 'mp:' || (v_pg ->> 'id'), (p #>> '{code,centavos}')::integer)
    on conflict (ref) do nothing;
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

  -- Programa de afiliados: a comissão nasce junto com o pagamento. Um pagamento gera no máximo uma comissão.
  if p -> 'comissao' is not null and v_pg is not null then
    insert into public.afiliado_comissoes (afiliado, indicado, payment_id, pago_centavos, centavos, libera_em)
    select a.user_id, v_user, v_pg ->> 'id', (p #>> '{comissao,pago}')::integer, (p #>> '{comissao,centavos}')::integer, (p #>> '{comissao,libera_em}')::timestamptz
      from public.afiliados a join public.afiliado_indicacoes i on i.afiliado = a.user_id and i.indicado = v_user
     where a.user_id = (p #>> '{comissao,afiliado}')::uuid and a.status = 'ativo'
    on conflict (payment_id) do nothing;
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

  -- Comissão de afiliado: a que ainda não foi paga é cancelada; a já paga vira um desconto no próximo repasse.
  update public.afiliado_comissoes set status = 'cancelada' where payment_id = p_payment and status = 'pendente';
  insert into public.afiliado_comissoes (afiliado, indicado, payment_id, pago_centavos, centavos, libera_em)
  select afiliado, indicado, 'estorno:' || payment_id, -pago_centavos, -centavos, now()
    from public.afiliado_comissoes where payment_id = p_payment and status = 'paga'
  on conflict (payment_id) do nothing;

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
  -- Créditos do Aura Code: tira exatamente o que este pagamento deu (o saldo pode ficar negativo).
  insert into public.code_creditos (user_id, delta, motivo, ref, valor_centavos)
  select user_id, -delta, 'estorno', 'estorno:mp:' || p_payment, -nullif(valor_centavos, 0)
    from public.code_creditos where ref = 'mp:' || p_payment and delta > 0
  on conflict (ref) do nothing;

  insert into public.pagamentos_mp (payment_id, status, user_id, produto, payer_id) values (p_payment, p_status, p_user, p_produto, p_payer);
  return 'desfeito';
end;
$$;

do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as assinatura from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname in ('aplicar_pagamento','estornar_pagamento')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.assinatura);
    execute format('grant execute on function %s to service_role', f.assinatura);
  end loop;
end $$;
