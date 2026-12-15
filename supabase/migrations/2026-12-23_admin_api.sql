-- =====================================================================
-- AURA — API administrativa (app/api/admin/v1), chamada pela admin da Koda com chave no cabeçalho.
-- Não apaga tabela nem linha. Pode rodar de novo sem problema.
-- Só o servidor (chave de serviço) lê e grava; anon/authenticated não têm acesso à tabela nem às funções.
-- =====================================================================

-- 1. Auditoria: uma linha por chamada aceita (leitura ou ação), com a chave usada (o id, nunca a chave).
--    Também é o contador dos limites por chave (vale para todas as instâncias da Vercel) e guarda a
--    idempotência das ações: a mesma Idempotency-Key devolve a primeira resposta, sem refazer a ação.
--    em = início da tentativa atual (uma ação que falhou e foi tentada de novo reabre a mesma linha).
create table if not exists public.admin_auditoria (
  id bigint generated always as identity primary key,
  em timestamptz not null default now(),
  chave_id text not null check (char_length(chave_id) <= 40),
  operador text check (char_length(operador) <= 120),
  tipo text not null check (tipo in ('leitura','acao')),
  rota text not null check (char_length(rota) <= 200),
  acao text check (acao in ('vencimento','creditos','cancelar-cartao')),
  alvo uuid,                                   -- sem FK de propósito: o registro fica se a conta for apagada
  pedido jsonb,
  status integer,                              -- vazio = em andamento
  resultado jsonb,                             -- só nas ações (antes e depois); leitura nunca guarda dados
  ip text check (char_length(ip) <= 64),
  idempotencia text unique check (char_length(idempotencia) between 8 and 80),
  tentativas integer not null default 1,
  fechado_em timestamptz
);
create index if not exists admin_auditoria_chave_idx on public.admin_auditoria (chave_id, tipo, em desc);
create index if not exists admin_auditoria_alvo_idx on public.admin_auditoria (alvo, em desc) where alvo is not null;
alter table public.admin_auditoria enable row level security;
revoke all on public.admin_auditoria from anon, authenticated;

-- 2. Abre a linha da chamada, com o limite contado aqui dentro (trava por chave: duas instâncias ao mesmo
--    tempo não passam do limite). Respostas:
--      {"id": n}                                         linha nova (ou reaberta), pode seguir
--      {"limite": true, "espera_s": n}                   passou do limite; nada gravado
--      {"id": n, "repetida": true, "status": s, "resultado": {...}}   mesma p_idem já fechada com 2xx
--      {"em_andamento": true}                            mesma p_idem aberta há menos de 60 s
--      {"conflito": true}                                mesma p_idem com outra ação ou outro alvo
--    Mesma p_idem fechada com erro, ou aberta há mais de 60 s: reabre a mesma linha (tentativas + 1).
--    Limites: leituras por minuto; ações por hora e por dia (janelas móveis), por chave.
create or replace function public.admin_api_abrir(
  p_chave text, p_operador text, p_tipo text, p_rota text, p_acao text, p_alvo uuid, p_pedido jsonb, p_ip text,
  p_idem text, p_lim_leituras_min integer, p_lim_acoes_hora integer, p_lim_acoes_dia integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_antiga public.admin_auditoria%rowtype;
  v_reabrir bigint;
  v_lim integer;
  v_janela interval;
  v_n integer;
  v_em timestamptz;
  v_espera integer := 0;
  v_id bigint;
begin
  if p_tipo is null or p_tipo not in ('leitura', 'acao') then
    raise exception 'admin_api_abrir: tipo inválido';
  end if;
  if p_tipo = 'acao' and (p_idem is null or p_acao is null) then
    raise exception 'admin_api_abrir: ação sem chave de idempotência';
  end if;

  perform pg_advisory_xact_lock(hashtext('admin:' || p_chave));

  if p_idem is not null then
    -- A mesma chave de idempotência pode chegar por outra chave da API (rotação no meio da nova tentativa).
    perform pg_advisory_xact_lock(hashtext('admin-idem:' || p_idem));
    -- for update: se a ação desta linha está gravando o efeito agora (admin_acao_travar), espera e lê o resultado dela,
    -- em vez de reabrir uma linha que acabou de ser fechada com 200 (a ação rodaria duas vezes).
    select * into v_antiga from public.admin_auditoria where idempotencia = p_idem for update;
    if found then
      if v_antiga.acao is distinct from p_acao or v_antiga.alvo is distinct from p_alvo then
        return jsonb_build_object('conflito', true);
      end if;
      if v_antiga.status between 200 and 299 then
        return jsonb_build_object('id', v_antiga.id, 'repetida', true, 'status', v_antiga.status, 'resultado', v_antiga.resultado);
      end if;
      if v_antiga.status is null and v_antiga.em > now() - interval '60 seconds' then
        return jsonb_build_object('em_andamento', true);
      end if;
      v_reabrir := v_antiga.id;
    end if;
  end if;

  for v_lim, v_janela in
    select p_lim_leituras_min, interval '1 minute' where p_tipo = 'leitura'
    union all select p_lim_acoes_hora, interval '1 hour' where p_tipo = 'acao'
    union all select p_lim_acoes_dia, interval '1 day' where p_tipo = 'acao'
  loop
    v_lim := greatest(coalesce(v_lim, 0), 0);
    select count(*) into v_n from public.admin_auditoria
      where chave_id = p_chave and tipo = p_tipo and em > now() - v_janela and id is distinct from v_reabrir;
    if v_n >= v_lim then
      -- Espera até sair da janela a linha que devolve uma vaga.
      select em into v_em from public.admin_auditoria
        where chave_id = p_chave and tipo = p_tipo and em > now() - v_janela and id is distinct from v_reabrir
        order by em offset (v_n - v_lim) limit 1;
      v_espera := greatest(v_espera, ceil(extract(epoch from (coalesce(v_em, now()) + v_janela - now())))::integer, 1);
    end if;
  end loop;
  if v_espera > 0 then
    return jsonb_build_object('limite', true, 'espera_s', v_espera);
  end if;

  if v_reabrir is not null then
    update public.admin_auditoria
      set em = now(), chave_id = p_chave, operador = p_operador, rota = p_rota, pedido = p_pedido, ip = p_ip,
          status = null, resultado = null, fechado_em = null, tentativas = tentativas + 1
      where id = v_reabrir;
    return jsonb_build_object('id', v_reabrir);
  end if;

  insert into public.admin_auditoria (chave_id, operador, tipo, rota, acao, alvo, pedido, ip, idempotencia)
    values (p_chave, p_operador, p_tipo, p_rota, p_acao, p_alvo, p_pedido, p_ip, p_idem)
    returning id into v_id;
  return jsonb_build_object('id', v_id);
end;
$$;
revoke execute on function public.admin_api_abrir(text, text, text, text, text, uuid, jsonb, text, text, integer, integer, integer) from anon, authenticated, public;
grant execute on function public.admin_api_abrir(text, text, text, text, text, uuid, jsonb, text, text, integer, integer, integer) to service_role;

-- 3. Fecha a linha com o status da resposta (e, nas ações, o resultado). Só fecha linha ainda aberta.
create or replace function public.admin_api_fechar(p_id bigint, p_status integer, p_resultado jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.admin_auditoria
    set status = p_status, resultado = p_resultado, fechado_em = now()
    where id = p_id and status is null;
end;
$$;
revoke execute on function public.admin_api_fechar(bigint, integer, jsonb) from anon, authenticated, public;
grant execute on function public.admin_api_fechar(bigint, integer, jsonb) to service_role;

-- =====================================================================
-- Leituras de clientes (lista e ficha). Só a chave de serviço chama; anon/authenticated não têm acesso.
-- =====================================================================

-- 4. Plano efetivo do chat: o da própria assinatura se ela vale (mesma regra de assinaturaVale em lib/plans.ts:
--    status active e vencimento vazio ou ainda não passado, com a tolerância de Pix/cartão único em p_tol dias
--    ou, com assinatura no cartão, p_tol_cartao dias; os números chegam por parâmetro para não repetir lib/plans.ts),
--    ou business, se for membro ativo de equipe cujo dono tem Business valendo. Senão free.
create or replace function public.admin_plano_efetivo(p_user uuid, p_tol integer, p_tol_cartao integer)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select case
    when p.plano = 'business' then 'business'
    when exists (
      select 1
      from public.equipe_membros m
      join public.equipes e on e.id = m.equipe_id
      join public.subscriptions sd on sd.user_id = e.dono
      where m.user_id = p_user and m.status = 'ativo'
        and sd.plan = 'business' and sd.status = 'active'
        and (sd.current_period_end is null
             or sd.current_period_end + make_interval(days => case when sd.provider_subscription_id is not null then p_tol_cartao else p_tol end) > now())
    ) then 'business'
    else coalesce(p.plano, 'free')
  end
  from (
    select (
      select s.plan
      from public.subscriptions s
      where s.user_id = p_user and s.plan in ('pro', 'business') and s.status = 'active'
        and (s.current_period_end is null
             or s.current_period_end + make_interval(days => case when s.provider_subscription_id is not null then p_tol_cartao else p_tol end) > now())
    ) as plano
  ) p;
$$;
revoke execute on function public.admin_plano_efetivo(uuid, integer, integer) from anon, authenticated, public;
grant execute on function public.admin_plano_efetivo(uuid, integer, integer) to service_role;

-- 5. Lista de clientes: profiles com a assinatura do chat, a do Studio (só se ainda vale) e o saldo de créditos.
--    p_busca procura em e-mail e nome (ilike; % _ e \ do texto são escapados); p_plano vazio = todos (free, pro, business,
--    pelo plano efetivo). `total` é a contagem do filtro inteiro, repetida em cada linha. Ordem: mais novas primeiro.
create or replace function public.admin_clientes(
  p_busca text, p_plano text, p_limite integer, p_offset integer, p_tol integer, p_tol_cartao integer)
returns table (id uuid, email text, nome text, criado_em timestamptz, plano text, vence timestamptz, cartao boolean,
               studio_plano text, saldo_studio integer, total bigint)
language sql
stable
security definer
set search_path = public
as $$
  with base as (
    select pr.id, pr.email, pr.full_name as nome, pr.created_at as criado_em,
           s.plan as plano_chat, s.current_period_end as vence_chat, s.provider_subscription_id as cartao_chat,
           sa.plano as studio_plano
    from public.profiles pr
    left join public.subscriptions s on s.user_id = pr.id and s.plan in ('pro', 'business')
    left join public.studio_assinaturas sa on sa.user_id = pr.id and sa.status = 'active'
      and (sa.current_period_end is null
           or sa.current_period_end + make_interval(days => case when sa.provider_subscription_id is not null then p_tol_cartao else p_tol end) > now())
    where coalesce(trim(p_busca), '') = ''
       or pr.email ilike '%' || replace(replace(replace(trim(p_busca), '\', '\\'), '%', '\%'), '_', '\_') || '%' escape '\'
       or pr.full_name ilike '%' || replace(replace(replace(trim(p_busca), '\', '\\'), '%', '\%'), '_', '\_') || '%' escape '\'
  ), filtrada as (
    -- O plano efetivo só é calculado para todas as contas quando há filtro por plano; sem filtro, só para a página.
    select b.*, case when coalesce(p_plano, '') = '' then null else public.admin_plano_efetivo(b.id, p_tol, p_tol_cartao) end as plano_filtro
    from base b
  ), pagina as (
    select f.*, count(*) over () as total
    from filtrada f
    where coalesce(p_plano, '') = '' or f.plano_filtro = p_plano
    order by f.criado_em desc, f.id
    limit greatest(coalesce(p_limite, 50), 1) offset greatest(coalesce(p_offset, 0), 0)
  )
  select g.id, g.email, g.nome, g.criado_em,
         coalesce(g.plano_filtro, public.admin_plano_efetivo(g.id, p_tol, p_tol_cartao)) as plano,
         case when g.plano_chat is not null then g.vence_chat end as vence,
         -- cartão: a coluna preenchida e a assinatura não cancelada em assinaturas_mp (a regra de admin_estender_vencimento)
         (g.plano_chat is not null and g.cartao_chat is not null
          and not exists (select 1 from public.assinaturas_mp m where m.preapproval_id = g.cartao_chat and m.status = 'cancelled')) as cartao,
         g.studio_plano,
         public.saldo_studio(g.id) as saldo_studio,
         g.total
  from pagina g
  order by g.criado_em desc, g.id;
$$;
revoke execute on function public.admin_clientes(text, text, integer, integer, integer, integer) from anon, authenticated, public;
grant execute on function public.admin_clientes(text, text, integer, integer, integer, integer) to service_role;

-- =====================================================================
-- Leituras de dinheiro e uso (lucro por plano, uso e custo por IA, Studio). Só a chave de serviço chama.
-- Meses e dias contam em UTC. Os preços (do chat e das imagens) chegam por parâmetro: a fonte é lib/precos.ts e lib/studio.ts.
-- =====================================================================

-- Índices por data para as leituras de todas as contas (os que já existem começam por user_id).
create index if not exists model_requests_created_idx on public.model_requests (created_at);
create index if not exists usage_day_idx on public.usage (day);

-- 6. Lucro do chat no mês (p_mes: qualquer dia do mês). Uma linha por plano efetivo de hoje (free, pro, business),
--    mais a linha visitante. O plano efetivo (admin_plano_efetivo) só é calculado para quem importa: quem paga, quem
--    é membro de equipe e quem teve uso ou Studio no mês; as demais contas são free sem custo.
--      contas            contas com aquele plano efetivo (visitante: chaves diferentes de '__total__' no mês)
--      lugares           pro: as contas pagantes; business: soma de equipes.assentos dos donos com Business valendo
--                        (dono sem equipe conta 1)
--      lugares_empresa   a parte de lugares em equipes com assentos >= p_min_empresa (preço Empresa)
--      contas_combo      contas pro com combo antigo do Studio valendo (o valor do combo é receita do Studio)
--      pedidos, custo_usd           usage do mês (visitante: uso_visitantes, só a linha '__total__')
--      custo_studio_usd  vídeos prontos (custo_usd; vazio conta 0,01, como no painel) e imagens
--                        (quantidade × preço do modelo em p_usd_imagem; em dobro no 4K do nano-banana-pro)
create or replace function public.admin_lucro_chat(
  p_mes date, p_tol integer, p_tol_cartao integer, p_min_empresa integer, p_usd_imagem jsonb)
returns table (plano text, contas integer, lugares integer, lugares_empresa integer, contas_combo integer,
               pedidos bigint, custo_usd numeric, custo_studio_usd numeric)
language sql
stable
security definer
set search_path = public
as $$
  with lim as (
    select d as dia_ini, (d + interval '1 month')::date as dia_fim,
           d::timestamp at time zone 'utc' as ini, (d + interval '1 month')::timestamp at time zone 'utc' as fim
    from (select (p_mes - (extract(day from p_mes)::integer - 1)) as d) x
  ), uso as (
    select u.user_id, sum(u.requests)::bigint as pedidos, sum(u.estimated_cost) as custo
    from public.usage u, lim
    where u.day >= lim.dia_ini and u.day < lim.dia_fim
    group by u.user_id
  ), studio as (
    select s.user_id, sum(s.custo) as custo
    from (
      select v.user_id, coalesce(v.custo_usd, 0.01) as custo
      from public.studio_videos v, lim
      where v.status = 'pronto' and v.created_at >= lim.ini and v.created_at < lim.fim
      union all
      select i.user_id, i.quantidade * coalesce((p_usd_imagem ->> i.modelo)::numeric, 0)
                        * case when i.resolucao = '4K' and i.modelo = 'nano-banana-pro' then 2 else 1 end
      from public.studio_imagens i, lim
      where i.created_at >= lim.ini and i.created_at < lim.fim
    ) s
    group by s.user_id
  ), pagantes as (
    select s.user_id, s.plan
    from public.subscriptions s
    where s.plan in ('pro', 'business') and s.status = 'active'
      and (s.current_period_end is null
           or s.current_period_end + make_interval(days => case when s.provider_subscription_id is not null then p_tol_cartao else p_tol end) > now())
  ), relevantes as (
    select p.user_id from pagantes p
    union select m.user_id from public.equipe_membros m where m.status = 'ativo' and m.user_id is not null
    union select u.user_id from uso u
    union select s.user_id from studio s
  ), efetivo as (
    select r.user_id, public.admin_plano_efetivo(r.user_id, p_tol, p_tol_cartao) as plano
    from relevantes r
  ), combo as (
    select sa.user_id
    from public.studio_assinaturas sa
    where sa.combo and sa.status = 'active'
      and (sa.current_period_end is null
           or sa.current_period_end + make_interval(days => case when sa.provider_subscription_id is not null then p_tol_cartao else p_tol end) > now())
  ), donos as (
    select greatest(coalesce(e.assentos, 1), 1) as assentos
    from pagantes p
    left join public.equipes e on e.dono = p.user_id
    where p.plan = 'business'
  ), por_plano as (
    select ef.plano, count(*)::integer as contas,
           count(c.user_id) filter (where ef.plano = 'pro')::integer as combos,
           coalesce(sum(u.pedidos), 0)::bigint as pedidos,
           coalesce(sum(u.custo), 0) as custo,
           coalesce(sum(st.custo), 0) as custo_studio
    from efetivo ef
    left join uso u on u.user_id = ef.user_id
    left join studio st on st.user_id = ef.user_id
    left join combo c on c.user_id = ef.user_id
    group by ef.plano
  )
  select 'visitante'::text,
         (select count(distinct v.chave) from public.uso_visitantes v, lim
           where v.chave <> '__total__' and v.dia >= lim.dia_ini and v.dia < lim.dia_fim)::integer,
         0, 0, 0,
         coalesce((select sum(v.pedidos) from public.uso_visitantes v, lim
           where v.chave = '__total__' and v.dia >= lim.dia_ini and v.dia < lim.dia_fim), 0)::bigint,
         coalesce((select sum(v.custo) from public.uso_visitantes v, lim
           where v.chave = '__total__' and v.dia >= lim.dia_ini and v.dia < lim.dia_fim), 0)::numeric,
         0::numeric
  union all
  select k.plano,
         case when k.plano = 'free'
              then greatest((select count(*) from public.profiles) - (select count(*) from efetivo where plano <> 'free'), 0)::integer
              else coalesce(pp.contas, 0) end,
         case k.plano when 'pro' then coalesce(pp.contas, 0)
                      when 'business' then (select coalesce(sum(d.assentos), 0) from donos d)::integer
                      else 0 end,
         case when k.plano = 'business'
              then (select coalesce(sum(d.assentos) filter (where d.assentos >= p_min_empresa), 0) from donos d)::integer
              else 0 end,
         case when k.plano = 'pro' then coalesce(pp.combos, 0) else 0 end,
         coalesce(pp.pedidos, 0)::bigint,
         coalesce(pp.custo, 0)::numeric,
         coalesce(pp.custo_studio, 0)::numeric
  from (values ('free'), ('pro'), ('business')) k(plano)
  left join por_plano pp on pp.plano = k.plano;
$$;
revoke execute on function public.admin_lucro_chat(date, integer, integer, integer, jsonb) from anon, authenticated, public;
grant execute on function public.admin_lucro_chat(date, integer, integer, integer, jsonb) to service_role;

-- 7. Receita do Studio por mês ('AAAA-MM'), de p_de a p_ate (dias inteiros). Desde a 2.2.0 a linha de créditos do plano
--    do chat guarda o valor pago pelo chat: por isso receita_centavos só soma linhas cuja ref é 'mp:<id>' de um pagamento
--    aprovado de produto do Studio (pagamentos_mp.produto <> 'plano': plano antigo do Studio, pacote avulso, combo).
--    O estorno ou chargeback desse pagamento (linha 'estorno:mp:<id>', com valor_centavos negativo) desconta no mês em
--    que aconteceu, como no painel do dono; o bônus de indicação desfeito ('estorno:mp:<id>:...') não tem valor.
--    creditos_do_plano: créditos que entraram com Pro e Business (pagamento do chat ou recarga mensal do anual).
create or replace function public.admin_receita_studio(p_de date, p_ate date)
returns table (mes text, receita_centavos bigint, creditos_do_plano bigint)
language sql
stable
security definer
set search_path = public
as $$
  select to_char(c.created_at at time zone 'utc', 'YYYY-MM') as mes,
         coalesce(sum(c.valor_centavos) filter (where pg.produto <> 'plano'), 0)::bigint,
         coalesce(sum(c.delta) filter (where c.motivo = 'plano' and (pg.produto = 'plano' or left(c.ref, 11) = 'anual-chat:')), 0)::bigint
  from public.studio_creditos c
  left join public.pagamentos_mp pg
    on pg.status = 'approved'
   and pg.payment_id = case when left(c.ref, 3) = 'mp:' then substr(c.ref, 4)
                            when left(c.ref, 11) = 'estorno:mp:' then split_part(c.ref, ':', 3) end
  where c.created_at >= p_de::timestamp at time zone 'utc'
    and c.created_at < (p_ate + 1)::timestamp at time zone 'utc'
  group by 1
  order by 1;
$$;
revoke execute on function public.admin_receita_studio(date, date) from anon, authenticated, public;
grant execute on function public.admin_receita_studio(date, date) to service_role;

-- 8. Uso de IA por tipo (model_requests.kind), de p_de a p_ate, com a mesma regra da função por modelo: pedidos = 'ok';
--    custo soma todas as linhas (um pedido parado ou que falhou depois de gastar também custa).
create or replace function public.admin_uso_por_tipo(p_de date, p_ate date)
returns table (tipo text, pedidos bigint, custo_usd numeric)
language sql
stable
security definer
set search_path = public
as $$
  select r.kind, count(*) filter (where r.status = 'ok')::bigint, coalesce(sum(r.estimated_cost), 0)
  from public.model_requests r
  where r.created_at >= p_de::timestamp at time zone 'utc'
    and r.created_at < (p_ate + 1)::timestamp at time zone 'utc'
  group by r.kind;
$$;
revoke execute on function public.admin_uso_por_tipo(date, date) from anon, authenticated, public;
grant execute on function public.admin_uso_por_tipo(date, date) to service_role;

-- 9. Uso de IA por provedor e modelo, de p_de a p_ate: pedidos = 'ok', erros = 'error'. Tokens e custo somam todas as
--    linhas (como o gatilho do usage: um pedido parado ou que falhou depois de gastar também custa).
create or replace function public.admin_uso_por_modelo(p_de date, p_ate date)
returns table (provider text, model text, pedidos bigint, erros bigint, prompt_tokens bigint, completion_tokens bigint, custo_usd numeric)
language sql
stable
security definer
set search_path = public
as $$
  select r.provider, r.model,
         count(*) filter (where r.status = 'ok')::bigint,
         count(*) filter (where r.status = 'error')::bigint,
         coalesce(sum(r.prompt_tokens), 0)::bigint,
         coalesce(sum(r.completion_tokens), 0)::bigint,
         coalesce(sum(r.estimated_cost), 0)
  from public.model_requests r
  where r.created_at >= p_de::timestamp at time zone 'utc'
    and r.created_at < (p_ate + 1)::timestamp at time zone 'utc'
  group by r.provider, r.model;
$$;
revoke execute on function public.admin_uso_por_modelo(date, date) from anon, authenticated, public;
grant execute on function public.admin_uso_por_modelo(date, date) to service_role;

-- 10. Uso de IA por dia (usage, de todas as contas), de p_de a p_ate. Só os dias com uso.
create or replace function public.admin_uso_por_dia(p_de date, p_ate date)
returns table (dia date, pedidos bigint, custo_usd numeric)
language sql
stable
security definer
set search_path = public
as $$
  select u.day, coalesce(sum(u.requests), 0)::bigint, coalesce(sum(u.estimated_cost), 0)
  from public.usage u
  where u.day >= p_de and u.day <= p_ate
  group by u.day
  order by u.day;
$$;
revoke execute on function public.admin_uso_por_dia(date, date) from anon, authenticated, public;
grant execute on function public.admin_uso_por_dia(date, date) to service_role;

-- 11. Studio por mês ('AAAA-MM'), de p_de a p_ate: as contas do painel do dono (app/api/studio/painel), somadas no banco
--     (o PostgREST corta a leitura em linhas; aqui não há corte). vendidos = créditos de plano e pacote; usados = vídeo
--     menos devolução; vencidos; videos e falhas = clipes. custo_usd = vídeos prontos (vazio conta 0,01) + imagens
--     (quantidade × preço do modelo em p_usd_imagem, em dobro no 4K do nano-banana-pro), que o painel não conta.
create or replace function public.admin_studio_meses(p_de date, p_ate date, p_usd_imagem jsonb)
returns table (mes text, vendidos bigint, usados bigint, vencidos bigint, videos bigint, falhas bigint, imagens bigint, custo_usd numeric)
language sql
stable
security definer
set search_path = public
as $$
  with lim as (
    select p_de::timestamp at time zone 'utc' as ini, (p_ate + 1)::timestamp at time zone 'utc' as fim
  ), partes as (
    select to_char(c.created_at at time zone 'utc', 'YYYY-MM') as mes,
           case when c.motivo in ('plano', 'pacote') then c.delta else 0 end as vendidos,
           case c.motivo when 'video' then -c.delta when 'devolucao' then -c.delta else 0 end as usados,
           case when c.motivo = 'vencido' then -c.delta else 0 end as vencidos,
           0 as videos, 0 as falhas, 0 as imagens, 0::numeric as custo
    from public.studio_creditos c, lim
    where c.created_at >= lim.ini and c.created_at < lim.fim
    union all
    select to_char(v.created_at at time zone 'utc', 'YYYY-MM'), 0, 0, 0,
           case when v.tipo = 'clipe' then 1 else 0 end,
           case when v.tipo = 'clipe' and v.status = 'erro' then 1 else 0 end,
           0,
           case when v.status = 'pronto' then coalesce(v.custo_usd, 0.01) else 0 end
    from public.studio_videos v, lim
    where v.created_at >= lim.ini and v.created_at < lim.fim
    union all
    select to_char(i.created_at at time zone 'utc', 'YYYY-MM'), 0, 0, 0, 0, 0, i.quantidade,
           i.quantidade * coalesce((p_usd_imagem ->> i.modelo)::numeric, 0)
             * case when i.resolucao = '4K' and i.modelo = 'nano-banana-pro' then 2 else 1 end
    from public.studio_imagens i, lim
    where i.created_at >= lim.ini and i.created_at < lim.fim
  )
  select p.mes, sum(p.vendidos)::bigint, sum(p.usados)::bigint, sum(p.vencidos)::bigint, sum(p.videos)::bigint,
         sum(p.falhas)::bigint, sum(p.imagens)::bigint, coalesce(sum(p.custo), 0)
  from partes p
  group by p.mes
  order by p.mes;
$$;
revoke execute on function public.admin_studio_meses(date, date, jsonb) from anon, authenticated, public;
grant execute on function public.admin_studio_meses(date, date, jsonb) to service_role;

-- 12. Studio por modelo, de p_de a p_ate: tipo 'video' = clipes prontos por modelo; tipo 'imagem' = imagens por modelo.
create or replace function public.admin_studio_modelos(p_de date, p_ate date)
returns table (tipo text, modelo text, quantidade bigint)
language sql
stable
security definer
set search_path = public
as $$
  select 'video'::text, v.modelo, count(*)::bigint
  from public.studio_videos v
  where v.tipo = 'clipe' and v.status = 'pronto'
    and v.created_at >= p_de::timestamp at time zone 'utc' and v.created_at < (p_ate + 1)::timestamp at time zone 'utc'
  group by v.modelo
  union all
  select 'imagem'::text, i.modelo, sum(i.quantidade)::bigint
  from public.studio_imagens i
  where i.created_at >= p_de::timestamp at time zone 'utc' and i.created_at < (p_ate + 1)::timestamp at time zone 'utc'
  group by i.modelo;
$$;
revoke execute on function public.admin_studio_modelos(date, date) from anon, authenticated, public;
grant execute on function public.admin_studio_modelos(date, date) to service_role;

-- 13. Avaliações (like e dislike) por IA, de p_de a p_ate (UTC): conta no banco para não passar do corte de 1000 linhas do
--     PostgREST. Só a IA da resposta (messages.provider e model); o texto da conversa nunca sai.
create or replace function public.admin_avaliacoes_por_modelo(p_de date, p_ate date)
returns table (provider text, model text, likes bigint, dislikes bigint)
language sql
stable
security definer
set search_path = public
as $$
  select m.provider, m.model,
         count(*) filter (where f.rating = 'like')::bigint,
         count(*) filter (where f.rating = 'dislike')::bigint
  from public.feedback f
  join public.messages m on m.id = f.message_id
  where f.created_at >= p_de::timestamp at time zone 'utc' and f.created_at < (p_ate + 1)::timestamp at time zone 'utc'
  group by m.provider, m.model;
$$;
revoke execute on function public.admin_avaliacoes_por_modelo(date, date) from anon, authenticated, public;
grant execute on function public.admin_avaliacoes_por_modelo(date, date) to service_role;

-- =====================================================================
-- Ações (estender vencimento, créditos do Studio, cancelar cartão). Só a chave de serviço chama.
-- Cada ação é idempotente pelo id da auditoria: uma linha parada há mais de 60 s é reaberta pela guarda e a ação
-- pode rodar de novo; o efeito e o resultado (status 200) são gravados na mesma transação, com a linha travada.
-- =====================================================================

-- 14. Cartões cancelados por cada ação (uma ação que falhou no meio e foi tentada de novo responde com todos).
create table if not exists public.admin_cartoes_cancelados (
  auditoria bigint not null references public.admin_auditoria(id) on delete cascade,
  preapproval_id text not null check (char_length(preapproval_id) <= 64),
  em timestamptz not null default now(),
  primary key (auditoria, preapproval_id)
);
alter table public.admin_cartoes_cancelados enable row level security;
revoke all on public.admin_cartoes_cancelados from anon, authenticated;

-- 15. Trava a linha da auditoria de uma ação (uso interno das funções abaixo). Recusa (exceção) linha que não é desta
--     ação, desta conta e deste pedido (p_pedido tem de estar contido em admin_auditoria.pedido). Linha já fechada:
--     devolve o resultado gravado, com "repetida": true, para a ação não ser refeita. Linha aberta: devolve null.
--     A trava vale até o fim da transação de quem chama: admin_api_abrir (que lê a linha com for update) espera por ela.
create or replace function public.admin_acao_travar(p_auditoria bigint, p_acao text, p_user uuid, p_pedido jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v public.admin_auditoria%rowtype;
begin
  select * into v from public.admin_auditoria where id = p_auditoria for update;
  if not found or v.tipo <> 'acao' or v.acao is distinct from p_acao or v.alvo is distinct from p_user
     or v.pedido is null or not (v.pedido @> p_pedido) then
    raise exception 'admin_acao_travar: a auditoria % não é deste pedido', p_auditoria;
  end if;
  if v.status is not null then
    if v.resultado is null or jsonb_typeof(v.resultado) <> 'object' then
      raise exception 'admin_acao_travar: a auditoria % foi fechada sem resultado', p_auditoria;
    end if;
    return v.resultado || jsonb_build_object('repetida', true);
  end if;
  return null;
end;
$$;
revoke execute on function public.admin_acao_travar(bigint, text, uuid, jsonb) from anon, authenticated, public;

-- 16. Estende o vencimento do plano do chat (subscriptions) ou do Studio (studio_assinaturas): só plano pago na linha
--     (chat: plan pro ou business) com status active; novo vencimento = o maior entre o atual e agora, mais p_dias.
--     Assinatura no cartão (provider_subscription_id preenchido) é recusada: ela renova sozinha. Não conta a que já está
--     cancelada em assinaturas_mp (a coluna fica preenchida quando a conta paga por Pix depois de cancelar o cartão).
--     Plano sem vencimento (current_period_end vazio: vale para sempre, lib/plans.ts) é recusado: estender daria a ele um
--     fim. proxima_recarga não muda.
--     Devolve {"produto", "antes", "depois"} (gravado na auditoria, com status 200, na mesma transação) ou
--     {"erro": "nao_encontrado" | "sem_plano" | "assinatura_no_cartao" | "sem_vencimento"} (nada gravado: a guarda fecha
--     a linha com o erro).
create or replace function public.admin_estender_vencimento(p_auditoria bigint, p_user uuid, p_produto text, p_dias integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_feito jsonb;
  v_plano text;
  v_status text;
  v_cartao text;
  v_antes timestamptz;
  v_depois timestamptz;
  v_res jsonb;
begin
  if p_produto is null or p_produto not in ('chat', 'studio') or p_dias is null or p_dias < 1 or p_dias > 365 then
    raise exception 'admin_estender_vencimento: produto ou dias inválidos';
  end if;
  v_feito := public.admin_acao_travar(p_auditoria, 'vencimento', p_user, jsonb_build_object('produto', p_produto, 'dias', p_dias));
  if v_feito is not null then
    return v_feito;
  end if;
  if not exists (select 1 from public.profiles where id = p_user) then
    return jsonb_build_object('erro', 'nao_encontrado');
  end if;

  if p_produto = 'chat' then
    select s.plan, s.status, s.provider_subscription_id, s.current_period_end into v_plano, v_status, v_cartao, v_antes
      from public.subscriptions s where s.user_id = p_user for update;
    if not found or v_plano not in ('pro', 'business') or v_status is distinct from 'active' then
      return jsonb_build_object('erro', 'sem_plano');
    end if;
  else
    select sa.plano, sa.status, sa.provider_subscription_id, sa.current_period_end into v_plano, v_status, v_cartao, v_antes
      from public.studio_assinaturas sa where sa.user_id = p_user for update;
    if not found or v_status is distinct from 'active' then
      return jsonb_build_object('erro', 'sem_plano');
    end if;
  end if;
  if coalesce(v_cartao, '') <> ''
     and not exists (select 1 from public.assinaturas_mp m where m.preapproval_id = v_cartao and m.status = 'cancelled') then
    return jsonb_build_object('erro', 'assinatura_no_cartao');
  end if;
  if v_antes is null then
    return jsonb_build_object('erro', 'sem_vencimento');
  end if;

  v_depois := greatest(v_antes, now()) + make_interval(days => p_dias);
  if p_produto = 'chat' then
    update public.subscriptions set current_period_end = v_depois, updated_at = now() where user_id = p_user;
  else
    update public.studio_assinaturas set current_period_end = v_depois, updated_at = now() where user_id = p_user;
  end if;
  v_res := jsonb_build_object('produto', p_produto, 'antes', v_antes, 'depois', v_depois);
  update public.admin_auditoria set status = 200, resultado = v_res, fechado_em = now() where id = p_auditoria;
  return v_res;
end;
$$;
revoke execute on function public.admin_estender_vencimento(bigint, uuid, text, integer) from anon, authenticated, public;
grant execute on function public.admin_estender_vencimento(bigint, uuid, text, integer) to service_role;

-- 17. Soma ou tira créditos do Studio (p_delta de -1000 a 1000, diferente de zero), na mesma trava da conta que
--     gastar_creditos_studio usa: o saldo nunca fica negativo. Linha em studio_creditos com motivo 'ajuste', sem valor
--     (não é receita) e ref 'admin:<id da auditoria>' (única: a mesma auditoria não credita duas vezes).
--     Devolve {"delta", "saldo"} (gravado na auditoria, com status 200, na mesma transação) ou
--     {"erro": "nao_encontrado" | "saldo_insuficiente"} (nada gravado).
create or replace function public.admin_ajustar_creditos_studio(p_auditoria bigint, p_user uuid, p_delta integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_feito jsonb;
  v_saldo integer;
  v_res jsonb;
begin
  if p_delta is null or p_delta = 0 or p_delta < -1000 or p_delta > 1000 then
    raise exception 'admin_ajustar_creditos_studio: delta inválido';
  end if;
  v_feito := public.admin_acao_travar(p_auditoria, 'creditos', p_user, jsonb_build_object('delta', p_delta));
  if v_feito is not null then
    return v_feito;
  end if;
  if not exists (select 1 from public.profiles where id = p_user) then
    return jsonb_build_object('erro', 'nao_encontrado');
  end if;

  perform pg_advisory_xact_lock(hashtext('studio:' || p_user::text));
  select coalesce(sum(delta), 0) into v_saldo from public.studio_creditos where user_id = p_user;
  if v_saldo + p_delta < 0 then
    return jsonb_build_object('erro', 'saldo_insuficiente');
  end if;
  insert into public.studio_creditos (user_id, delta, motivo, ref) values (p_user, p_delta, 'ajuste', 'admin:' || p_auditoria);
  v_res := jsonb_build_object('delta', p_delta, 'saldo', v_saldo + p_delta);
  update public.admin_auditoria set status = 200, resultado = v_res, fechado_em = now() where id = p_auditoria;
  return v_res;
end;
$$;
revoke execute on function public.admin_ajustar_creditos_studio(bigint, uuid, integer) from anon, authenticated, public;
grant execute on function public.admin_ajustar_creditos_studio(bigint, uuid, integer) to service_role;

-- 18. Marca como cancelada uma assinatura no cartão que o Mercado Pago acabou de cancelar (o servidor chama depois de
--     cancelarAssinatura) e anota em admin_cartoes_cancelados que foi esta ação. Assinatura antiga que só existe na coluna
--     provider_subscription_id (sem linha em assinaturas_mp) ganha a linha, já cancelada, com p_produto.
--     Devolve false se a assinatura é de outra conta (nada gravado).
create or replace function public.admin_marcar_cartao_cancelado(p_auditoria bigint, p_user uuid, p_preapproval text, p_produto text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_dono uuid;
begin
  if p_preapproval is null or p_preapproval = '' or p_produto is null or p_produto not in ('plano', 'studio', 'combo') then
    raise exception 'admin_marcar_cartao_cancelado: pedido inválido';
  end if;
  perform 1 from public.admin_auditoria
    where id = p_auditoria and tipo = 'acao' and acao = 'cancelar-cartao' and alvo = p_user and status is null;
  if not found then
    raise exception 'admin_marcar_cartao_cancelado: a auditoria % não é deste pedido ou já foi fechada', p_auditoria;
  end if;
  select user_id into v_dono from public.assinaturas_mp where preapproval_id = p_preapproval for update;
  if v_dono is not null and v_dono <> p_user then
    return false;
  end if;
  if v_dono is not null then
    update public.assinaturas_mp set status = 'cancelled', updated_at = now() where preapproval_id = p_preapproval;
  else
    insert into public.assinaturas_mp (preapproval_id, user_id, produto, status) values (p_preapproval, p_user, p_produto, 'cancelled');
  end if;
  insert into public.admin_cartoes_cancelados (auditoria, preapproval_id) values (p_auditoria, p_preapproval) on conflict do nothing;
  return true;
end;
$$;
revoke execute on function public.admin_marcar_cartao_cancelado(bigint, uuid, text, text) from anon, authenticated, public;
grant execute on function public.admin_marcar_cartao_cancelado(bigint, uuid, text, text) to service_role;
