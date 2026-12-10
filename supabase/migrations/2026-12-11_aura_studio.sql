-- Aura Studio (11/12/2026): vídeos com IA, créditos e planos próprios do Studio.
-- Rodar no Supabase: SQL Editor → colar tudo → Run. Pode rodar mais de uma vez (idempotente).

-- 1) Extrato de créditos: cada entrada soma (compra, plano, teste, devolução) ou tira (vídeo gerado).
--    O saldo é a soma. `ref` único impede crédito em dobro (id do pagamento, "teste:<user>", "video:<id>").
create table if not exists public.studio_creditos (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  delta integer not null check (delta <> 0),
  motivo text not null check (motivo in ('plano','pacote','teste','video','devolucao','ajuste')),
  ref text not null unique,
  created_at timestamptz not null default now()
);
create index if not exists studio_creditos_user_idx on public.studio_creditos (user_id);
alter table public.studio_creditos enable row level security;
drop policy if exists "studio_creditos_select_own" on public.studio_creditos;
create policy "studio_creditos_select_own" on public.studio_creditos for select using (auth.uid() = user_id);
revoke insert, update, delete on public.studio_creditos from anon, authenticated; -- só o servidor grava

-- 2) Assinatura do Studio (separada do plano de chat).
create table if not exists public.studio_assinaturas (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plano text not null check (plano in ('studio-start','studio-criador','studio-agencia')),
  status text not null default 'active',
  provider_subscription_id text,
  current_period_end timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.studio_assinaturas enable row level security;
drop policy if exists "studio_assinaturas_select_own" on public.studio_assinaturas;
create policy "studio_assinaturas_select_own" on public.studio_assinaturas for select using (auth.uid() = user_id);
revoke insert, update, delete on public.studio_assinaturas from anon, authenticated;

-- 3) Vídeos gerados.
create table if not exists public.studio_videos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  modelo text not null,
  endpoint text not null,
  pedido text not null check (char_length(pedido) <= 1500),
  prompt_final text,
  com_imagem boolean not null default false,
  duracao integer not null,
  formato text not null,
  som boolean not null default false,
  creditos integer not null check (creditos > 0),
  status text not null default 'fila' check (status in ('fila','gerando','pronto','erro','demo')),
  request_id text unique,
  status_url text,
  response_url text,
  video_url text,
  erro text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists studio_videos_user_idx on public.studio_videos (user_id, created_at desc);
alter table public.studio_videos enable row level security;
drop policy if exists "studio_videos_select_own" on public.studio_videos;
create policy "studio_videos_select_own" on public.studio_videos for select using (auth.uid() = user_id);
revoke insert, update, delete on public.studio_videos from anon, authenticated;

-- 4) Gastar créditos de forma atômica: trava a conta, confere o saldo e só então debita.
--    Devolve o saldo depois do débito, ou -1 se não havia créditos suficientes.
create or replace function public.gastar_creditos_studio(p_user uuid, p_qtd integer, p_ref text)
returns integer language plpgsql security definer set search_path = public as $$
declare saldo integer;
begin
  if p_qtd <= 0 then raise exception 'quantidade invalida'; end if;
  perform pg_advisory_xact_lock(hashtext('studio:' || p_user::text));
  select coalesce(sum(delta), 0) into saldo from public.studio_creditos where user_id = p_user;
  if saldo < p_qtd then return -1; end if;
  insert into public.studio_creditos (user_id, delta, motivo, ref) values (p_user, -p_qtd, 'video', p_ref);
  return saldo - p_qtd;
end;
$$;
revoke execute on function public.gastar_creditos_studio(uuid, integer, text) from anon, authenticated, public;

-- 5) Saldo (leitura simples para o servidor).
create or replace function public.saldo_studio(p_user uuid)
returns integer language sql stable security definer set search_path = public as $$
  select coalesce(sum(delta), 0)::integer from public.studio_creditos where user_id = p_user;
$$;
revoke execute on function public.saldo_studio(uuid) from anon, authenticated, public;
