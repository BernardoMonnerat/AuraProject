-- =====================================================================
-- AURA — correções de segurança do chat, limites de uso e equipe (revisão de 2026-12-12)
-- Não apaga tabela nem linha. Pode rodar de novo sem problema (idempotente).
-- Rodar no Supabase: SQL Editor → colar tudo → Run.
-- =====================================================================

-- 1. Resposta parada no meio (ou que falhou depois de já ter vindo texto) passa a contar.
--    Antes ela fechava como 'error', sem custo (o custo da OpenRouter só chega no último pedaço) e o gatilho
--    só contava 'ok': quem clicava em "Parar" no fim de cada resposta usava a IA de graça, sem limite.
--    Agora o servidor fecha como 'parado', com o custo estimado pelos tokens já gerados, e o gatilho conta.
alter table public.model_requests drop constraint if exists model_requests_status_check;
alter table public.model_requests
  add constraint model_requests_status_check check (status in ('pending','ok','error','parado'));

-- Gatilho de uso: um pedido conta quando vira 'ok' ou 'parado' (no insert ou na troca de pending para um deles);
-- tokens e custo somam sempre (inclusive em 'error', ex.: o intérprete gastou e depois algo falhou).
create or replace function public.bump_usage()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  became_counted boolean;
  d_prompt bigint;
  d_completion bigint;
  d_cost numeric;
begin
  if tg_op = 'INSERT' then
    became_counted := (new.status in ('ok','parado'));
    d_prompt := coalesce(new.prompt_tokens, 0);
    d_completion := coalesce(new.completion_tokens, 0);
    d_cost := coalesce(new.estimated_cost, 0);
  else
    became_counted := (new.status in ('ok','parado') and old.status not in ('ok','parado'));
    d_prompt := coalesce(new.prompt_tokens, 0) - coalesce(old.prompt_tokens, 0);
    d_completion := coalesce(new.completion_tokens, 0) - coalesce(old.completion_tokens, 0);
    d_cost := coalesce(new.estimated_cost, 0) - coalesce(old.estimated_cost, 0);
  end if;

  insert into public.usage (user_id, day, requests, prompt_tokens, completion_tokens, estimated_cost)
  values (
    new.user_id,
    (new.created_at at time zone 'utc')::date,
    (case when became_counted then 1 else 0 end),
    greatest(d_prompt, 0),
    greatest(d_completion, 0),
    greatest(d_cost, 0)
  )
  on conflict (user_id, day) do update set
    requests = public.usage.requests + (case when became_counted then 1 else 0 end),
    prompt_tokens = public.usage.prompt_tokens + greatest(d_prompt, 0),
    completion_tokens = public.usage.completion_tokens + greatest(d_completion, 0),
    estimated_cost = public.usage.estimated_cost + greatest(d_cost, 0);
  return new;
end;
$$;

drop trigger if exists on_model_request_insert on public.model_requests;
drop trigger if exists on_model_request_change on public.model_requests;
create trigger on_model_request_change
  after insert or update of status, prompt_tokens, completion_tokens, estimated_cost on public.model_requests
  for each row execute procedure public.bump_usage();

-- 2. Cota diária atômica em uso_visitantes (demonstração do site): gasta 1 só se ainda couber no limite.
--    Antes o teto diário da demonstração e o limite por visitante ficavam só na memória de cada servidor
--    (zeravam a cada reinício, e cada servidor tinha o seu). Chaves usadas: '__demo__' (teto do servidor)
--    e 'd:<resumo do IP>' (limite por visitante).
create or replace function public.consumir_uso_visitante(p_chave text, p_limite integer)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ok boolean;
begin
  if p_limite is null or p_limite <= 0 then
    return false;
  end if;
  insert into public.uso_visitantes as u (chave, dia, pedidos, custo)
  values (p_chave, (now() at time zone 'utc')::date, 1, 0)
  on conflict (chave, dia) do update set pedidos = u.pedidos + 1
    where u.pedidos < p_limite
  returning true into v_ok;
  return coalesce(v_ok, false);
end;
$$;
revoke execute on function public.consumir_uso_visitante(text, integer) from public, anon, authenticated;
grant execute on function public.consumir_uso_visitante(text, integer) to service_role;

-- 3. Convites da equipe vencem em 7 dias. Convites antigos ganham 7 dias a partir de quando foram criados.
alter table public.equipe_membros add column if not exists convite_expira timestamptz;
alter table public.equipe_membros alter column convite_expira set default (now() + interval '7 days');
update public.equipe_membros
  set convite_expira = created_at + interval '7 days'
  where status = 'convidado' and convite_expira is null;

-- 4. Convite com checagem de lugares atômica: trava a linha da equipe, então dois convites ao mesmo tempo
--    não passam do número de lugares. Convite vencido não ocupa lugar; convidar de novo o mesmo e-mail
--    com convite vencido gera um link novo. Convite sem data (convite_expira nulo) conta como vencido, como na
--    aceitação (app/api/equipe/aceitar) e no painel (app/api/equipe). Respostas: 'ok' | 'lugares' | 'ja_convidado' | 'sem_equipe'.
create or replace function public.convidar_membro(p_equipe uuid, p_email text, p_token text, p_dias integer default 7)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_assentos integer;
  v_id uuid;
  v_status text;
  v_vence timestamptz;
  v_usados integer;
  v_dias integer := least(greatest(coalesce(p_dias, 7), 1), 30);
begin
  select assentos into v_assentos from public.equipes where id = p_equipe for update;
  if not found then
    return 'sem_equipe';
  end if;

  select id, status, convite_expira into v_id, v_status, v_vence
    from public.equipe_membros where equipe_id = p_equipe and email = p_email;
  if v_id is not null and (v_status = 'ativo' or v_vence > now()) then
    return 'ja_convidado';
  end if;

  select count(*) into v_usados
    from public.equipe_membros
    where equipe_id = p_equipe
      and (status = 'ativo' or (status = 'convidado' and convite_expira > now()));
  if v_usados >= v_assentos then
    return 'lugares';
  end if;

  if v_id is not null then
    update public.equipe_membros
      set convite_token = p_token, convite_expira = now() + make_interval(days => v_dias)
      where id = v_id;
  else
    insert into public.equipe_membros (equipe_id, email, convite_token, convite_expira)
      values (p_equipe, p_email, p_token, now() + make_interval(days => v_dias));
  end if;
  return 'ok';
end;
$$;
revoke execute on function public.convidar_membro(uuid, text, text, integer) from public, anon, authenticated;
grant execute on function public.convidar_membro(uuid, text, text, integer) to service_role;
