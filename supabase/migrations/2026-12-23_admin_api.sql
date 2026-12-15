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
    select * into v_antiga from public.admin_auditoria where idempotencia = p_idem;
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
         (g.plano_chat is not null and g.cartao_chat is not null) as cartao,
         g.studio_plano,
         public.saldo_studio(g.id) as saldo_studio,
         g.total
  from pagina g
  order by g.criado_em desc, g.id;
$$;
revoke execute on function public.admin_clientes(text, text, integer, integer, integer, integer) from anon, authenticated, public;
grant execute on function public.admin_clientes(text, text, integer, integer, integer, integer) to service_role;
