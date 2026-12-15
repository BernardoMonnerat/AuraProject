-- =====================================================================
-- AURA — Supabase schema completo (rode uma vez num projeto NOVO, em Supabase > SQL Editor)
-- Já inclui TODAS as migrações de supabase/migrations/ (as de setembro e as de dezembro, até a última).
-- Quem já tem um banco rodando NÃO roda este arquivo: aplica só as migrações que faltam, em ordem.
-- Tables: profiles, chats, messages, model_requests, usage, subscriptions, feedback, waitlist
--         (+ equipes, WhatsApp, visitantes, Studio, registros de acesso e pagamentos: seções no fim).
-- Row Level Security: every user sees only their rows.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- profiles (1:1 with auth.users) ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  avatar_url text,
  created_at timestamptz not null default now()
);

-- ---------- subscriptions (plan per user; Stripe-ready) ----------
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  plan text not null default 'free' check (plan in ('free','pro','business')),
  status text not null default 'active',
  provider text,                       -- e.g. 'stripe' (future)
  provider_customer_id text,
  provider_subscription_id text,
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- chats ----------
create table if not exists public.chats (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'New chat' check (char_length(title) between 1 and 200),
  mode text not null default 'auto' check (char_length(mode) between 1 and 40),   -- auto | fast | think | <catalog model id>
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists chats_user_updated_idx on public.chats (user_id, updated_at desc);

-- ---------- messages ----------
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid not null references public.chats(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user','assistant','system')),
  content text not null check (char_length(content) <= 200000),
  provider text,                       -- openai | anthropic | google | xai | meta | mistral | openrouter
  model text,                          -- OpenRouter model id that produced the answer
  route_category text,                 -- simple | reasoning | coding | research | creative | long_context | synthesis
  created_at timestamptz not null default now()
);
create index if not exists messages_chat_created_idx on public.messages (chat_id, created_at);

-- ---------- model_requests (one row per call to the multi-model layer) ----------
create table if not exists public.model_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  chat_id uuid references public.chats(id) on delete set null,
  message_id uuid references public.messages(id) on delete set null,
  kind text not null default 'chat' check (kind in ('chat','compare','synthesis')),
  requested_mode text not null,        -- what the user asked for (auto/fast/think/model id)
  route_category text,
  provider text,
  model text,
  prompt_tokens integer,
  completion_tokens integer,
  estimated_cost numeric(12,6),        -- USD, as reported by the provider layer when available
  latency_ms integer,
  status text not null default 'ok' check (status in ('pending','ok','error')),
  error_code text,
  created_at timestamptz not null default now(),
  constraint model_requests_nonnegative check (
    coalesce(prompt_tokens, 0) >= 0 and coalesce(completion_tokens, 0) >= 0
    and coalesce(estimated_cost, 0) >= 0 and coalesce(latency_ms, 0) >= 0
  )
);
create index if not exists model_requests_user_created_idx on public.model_requests (user_id, created_at desc);
create index if not exists model_requests_user_status_idx on public.model_requests (user_id, status, created_at desc);

-- ---------- usage (daily rollup per user, maintained by trigger) ----------
create table if not exists public.usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  requests integer not null default 0,
  prompt_tokens bigint not null default 0,
  completion_tokens bigint not null default 0,
  estimated_cost numeric(12,6) not null default 0,
  primary key (user_id, day)
);

-- ---------- feedback (like / dislike per message) ----------
create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  message_id uuid not null references public.messages(id) on delete cascade,
  rating text not null check (rating in ('like','dislike')),
  comment text check (comment is null or char_length(comment) <= 2000),
  created_at timestamptz not null default now(),
  unique (user_id, message_id)
);

-- ---------- waitlist (public early-access form) ----------
create table if not exists public.waitlist (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) <= 120),
  email text not null check (char_length(email) <= 200),
  whatsapp text check (whatsapp is null or char_length(whatsapp) <= 40),
  main_use text check (main_use is null or char_length(main_use) <= 80),
  source text not null default 'landing',
  created_at timestamptz not null default now()
);
create unique index if not exists waitlist_email_idx on public.waitlist (lower(email));

-- =====================================================================
-- Functions & triggers
-- =====================================================================

-- Create profile + free subscription when a user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'),
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do nothing;

  insert into public.subscriptions (user_id, plan, status)
  values (new.id, 'free', 'active')
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Keep chats.updated_at fresh (used for sidebar ordering)
create or replace function public.touch_chat_on_message()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.chats set updated_at = now() where id = new.chat_id;
  return new;
end;
$$;

drop trigger if exists on_message_insert_touch_chat on public.messages;
create trigger on_message_insert_touch_chat
  after insert on public.messages
  for each row execute procedure public.touch_chat_on_message();

-- Roll every model request into the daily usage table.
-- A request counts when it becomes 'ok' (insert, or pending→ok update); tokens/cost are summed either way.
create or replace function public.bump_usage()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  became_ok boolean;
  d_prompt bigint;
  d_completion bigint;
  d_cost numeric;
begin
  if tg_op = 'INSERT' then
    became_ok := (new.status = 'ok');
    d_prompt := coalesce(new.prompt_tokens, 0);
    d_completion := coalesce(new.completion_tokens, 0);
    d_cost := coalesce(new.estimated_cost, 0);
  else
    became_ok := (new.status = 'ok' and old.status <> 'ok');
    d_prompt := coalesce(new.prompt_tokens, 0) - coalesce(old.prompt_tokens, 0);
    d_completion := coalesce(new.completion_tokens, 0) - coalesce(old.completion_tokens, 0);
    d_cost := coalesce(new.estimated_cost, 0) - coalesce(old.estimated_cost, 0);
  end if;

  insert into public.usage (user_id, day, requests, prompt_tokens, completion_tokens, estimated_cost)
  values (
    new.user_id,
    (new.created_at at time zone 'utc')::date,
    (case when became_ok then 1 else 0 end),
    greatest(d_prompt, 0),
    greatest(d_completion, 0),
    greatest(d_cost, 0)
  )
  on conflict (user_id, day) do update set
    requests = public.usage.requests + (case when became_ok then 1 else 0 end),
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

-- =====================================================================
-- Row Level Security
-- =====================================================================

alter table public.profiles       enable row level security;
alter table public.subscriptions  enable row level security;
alter table public.chats          enable row level security;
alter table public.messages       enable row level security;
alter table public.model_requests enable row level security;
alter table public.usage          enable row level security;
alter table public.feedback       enable row level security;
alter table public.waitlist       enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles for select using (auth.uid() = id);
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = id);

drop policy if exists "subscriptions_select_own" on public.subscriptions;
create policy "subscriptions_select_own" on public.subscriptions for select using (auth.uid() = user_id);

drop policy if exists "chats_all_own" on public.chats;
create policy "chats_all_own" on public.chats for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- messages: a row must belong to the user AND to a chat the user owns (ownership through the relation)
drop policy if exists "messages_all_own" on public.messages;
drop policy if exists "messages_select_own" on public.messages;
create policy "messages_select_own" on public.messages for select using (auth.uid() = user_id);
drop policy if exists "messages_insert_own" on public.messages;
create policy "messages_insert_own" on public.messages for insert
  with check (auth.uid() = user_id and exists (select 1 from public.chats c where c.id = chat_id and c.user_id = auth.uid()));
drop policy if exists "messages_update_own" on public.messages;
create policy "messages_update_own" on public.messages for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "messages_delete_own" on public.messages;
create policy "messages_delete_own" on public.messages for delete using (auth.uid() = user_id);

drop policy if exists "model_requests_select_own" on public.model_requests;
create policy "model_requests_select_own" on public.model_requests for select using (auth.uid() = user_id);
drop policy if exists "model_requests_insert_own" on public.model_requests;
create policy "model_requests_insert_own" on public.model_requests for insert with check (auth.uid() = user_id);

drop policy if exists "usage_select_own" on public.usage;
create policy "usage_select_own" on public.usage for select using (auth.uid() = user_id);

-- feedback: only on the user's own messages
drop policy if exists "feedback_all_own" on public.feedback;
drop policy if exists "feedback_select_own" on public.feedback;
create policy "feedback_select_own" on public.feedback for select using (auth.uid() = user_id);
drop policy if exists "feedback_insert_own" on public.feedback;
create policy "feedback_insert_own" on public.feedback for insert
  with check (auth.uid() = user_id and exists (select 1 from public.messages m where m.id = message_id and m.user_id = auth.uid()));
drop policy if exists "feedback_update_own" on public.feedback;
create policy "feedback_update_own" on public.feedback for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "feedback_delete_own" on public.feedback;
create policy "feedback_delete_own" on public.feedback for delete using (auth.uid() = user_id);

-- Anyone may join the waitlist; nobody can read it from the client.
drop policy if exists "waitlist_insert_public" on public.waitlist;
create policy "waitlist_insert_public" on public.waitlist for insert to anon, authenticated with check (true);

-- =====================================================================
-- Privileges (defense in depth on top of RLS)
-- =====================================================================
revoke insert, update, delete on public.usage from anon, authenticated;          -- only the trigger writes usage
revoke insert, update, delete on public.subscriptions from anon, authenticated;  -- plan changes come from the server (Stripe webhook, later)
revoke all on public.waitlist from anon, authenticated;
grant insert on public.waitlist to anon, authenticated;                          -- public form: insert only, never read

-- =====================================================================
-- Da migração 2026-09-10_security_hardening.sql: limites de tamanho
-- =====================================================================
-- 3. Size limits at the database (the last line of defense against oversized writes from any client)
alter table public.chats drop constraint if exists chats_title_len;
alter table public.chats add constraint chats_title_len check (char_length(title) between 1 and 200);
alter table public.chats drop constraint if exists chats_mode_len;
alter table public.chats add constraint chats_mode_len check (char_length(mode) between 1 and 40);
alter table public.messages drop constraint if exists messages_content_len;
alter table public.messages add constraint messages_content_len check (char_length(content) <= 200000);
alter table public.feedback drop constraint if exists feedback_comment_len;
alter table public.feedback add constraint feedback_comment_len check (comment is null or char_length(comment) <= 2000);
alter table public.waitlist drop constraint if exists waitlist_len;
alter table public.waitlist add constraint waitlist_len check (
  char_length(name) <= 120 and char_length(email) <= 200
  and (whatsapp is null or char_length(whatsapp) <= 40)
  and (main_use is null or char_length(main_use) <= 80)
);

-- =====================================================================
-- Da migração 2026-12-10_recursos_novos.sql
-- =====================================================================
-- Recursos novos (10/12/2026): alerta de divergência e fontes nas mensagens, pacotes de mensagens extras,
-- equipes do plano Business e Aura no WhatsApp.
-- Rodar no Supabase: SQL Editor → colar tudo → Run. Pode rodar mais de uma vez (idempotente).

-- 1) Dados extras de cada mensagem: anexos (só nomes), fontes da busca na web, divergência.
alter table public.messages add column if not exists meta jsonb;

-- 2) Pacotes de mensagens extras (compra avulsa). Somam ao teto de uso do mês em que foram comprados.
create table if not exists public.pacotes_extras (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  payment_id text not null unique,             -- id do pagamento no Mercado Pago (evita crédito em dobro)
  usd numeric(10,4) not null check (usd > 0),  -- orçamento extra de IA, em dólar (lib/precos.ts → PACOTE)
  mes date not null,                           -- primeiro dia do mês (UTC) em que vale
  created_at timestamptz not null default now()
);
create index if not exists pacotes_extras_user_mes_idx on public.pacotes_extras (user_id, mes);
alter table public.pacotes_extras enable row level security;
drop policy if exists "pacotes_select_own" on public.pacotes_extras;
create policy "pacotes_select_own" on public.pacotes_extras for select using (auth.uid() = user_id);
revoke insert, update, delete on public.pacotes_extras from anon, authenticated; -- só o servidor (aviso do Mercado Pago) grava

-- 3) Equipes do plano Business: o gestor compra N lugares e convida pessoas.
create table if not exists public.equipes (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null unique references auth.users(id) on delete cascade,
  nome text not null default 'Minha equipe' check (char_length(nome) between 1 and 80),
  assentos integer not null default 1 check (assentos between 1 and 500),
  created_at timestamptz not null default now()
);
create table if not exists public.equipe_membros (
  id uuid primary key default gen_random_uuid(),
  equipe_id uuid not null references public.equipes(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,   -- vazio enquanto o convite não foi aceito
  email text not null check (char_length(email) <= 200),
  papel text not null default 'membro' check (papel in ('gestor','membro')),
  status text not null default 'convidado' check (status in ('convidado','ativo')),
  convite_token text unique,                                   -- vai no link de convite; apagado ao aceitar
  created_at timestamptz not null default now(),
  unique (equipe_id, email)
);
create unique index if not exists equipe_membros_user_idx on public.equipe_membros (user_id) where user_id is not null;
alter table public.equipes enable row level security;
alter table public.equipe_membros enable row level security;
-- Leitura: o dono vê a equipe; cada membro vê a própria linha. Escrita: só o servidor (rotas /api/equipe/*).
drop policy if exists "equipes_select_dono" on public.equipes;
create policy "equipes_select_dono" on public.equipes for select using (auth.uid() = dono);
drop policy if exists "membros_select" on public.equipe_membros;
create policy "membros_select" on public.equipe_membros for select
  using (auth.uid() = user_id or exists (select 1 from public.equipes e where e.id = equipe_id and e.dono = auth.uid()));
revoke insert, update, delete on public.equipes from anon, authenticated;
revoke insert, update, delete on public.equipe_membros from anon, authenticated;

-- 4) Aura no WhatsApp: número vinculado à conta por um código que a própria pessoa envia do WhatsApp.
create table if not exists public.whatsapp_vinculos (
  user_id uuid primary key references auth.users(id) on delete cascade,
  telefone text unique,                          -- só números, com DDI (ex.: 5521999998888); vazio até confirmar
  codigo text,                                   -- 6 dígitos, vale 15 minutos
  codigo_expira timestamptz,
  chat_id uuid references public.chats(id) on delete set null, -- conversa "WhatsApp" no histórico
  verificado_em timestamptz,
  created_at timestamptz not null default now()
);
alter table public.whatsapp_vinculos enable row level security;
drop policy if exists "whatsapp_select_own" on public.whatsapp_vinculos;
create policy "whatsapp_select_own" on public.whatsapp_vinculos for select using (auth.uid() = user_id);
revoke insert, update, delete on public.whatsapp_vinculos from anon, authenticated;

-- 5) Pedidos de IA ganham o tipo "divergencia" (checagem barata depois do Comparar) e "whatsapp".
alter table public.model_requests drop constraint if exists model_requests_kind_check;
alter table public.model_requests add constraint model_requests_kind_check
  check (kind in ('chat','compare','synthesis','divergencia','whatsapp'));

-- 6) Uso de quem não tem conta (visitante). A chave é um resumo (hash) do IP: nenhum IP fica gravado.
--    A linha chave='__total__' soma o custo de todos os visitantes do dia (teto do servidor).
create table if not exists public.uso_visitantes (
  chave text not null check (char_length(chave) <= 80),
  dia date not null,
  pedidos integer not null default 0,
  custo numeric(12,6) not null default 0,
  primary key (chave, dia)
);
alter table public.uso_visitantes enable row level security;
revoke all on public.uso_visitantes from anon, authenticated; -- só o servidor (chave de serviço) lê e grava

create or replace function public.somar_uso_visitante(p_chave text, p_pedidos integer, p_custo numeric)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.uso_visitantes (chave, dia, pedidos, custo)
  values (p_chave, (now() at time zone 'utc')::date, greatest(p_pedidos, 0), greatest(p_custo, 0))
  on conflict (chave, dia) do update set
    pedidos = greatest(public.uso_visitantes.pedidos + p_pedidos, 0), -- p_pedidos = -1 devolve uma pergunta que falhou
    custo = public.uso_visitantes.custo + greatest(p_custo, 0);
end;
$$;
revoke execute on function public.somar_uso_visitante(text, integer, numeric) from anon, authenticated, public;

-- 7) Marca os pedidos que usaram busca na internet (limite diário por plano em lib/plans.ts → webPorDia).
alter table public.model_requests add column if not exists web boolean not null default false;
create index if not exists model_requests_user_web_idx on public.model_requests (user_id, created_at) where web;

-- =====================================================================
-- Da migração 2026-12-11_aura_studio.sql
-- =====================================================================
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

-- =====================================================================
-- Da migração 2026-12-12_studio_recursos.sql
-- =====================================================================
-- Aura Studio, recursos novos (12/12/2026): vídeo completo em cenas, acabamento (legenda, voz, música),
-- kit da marca, indicação, plano anual, combinado com o chat, créditos que vencem em 2 meses,
-- vídeos guardados no armazenamento do próprio site e painel de custos.
-- Rodar DEPOIS de 2026-12-11_aura_studio.sql. Pode rodar mais de uma vez (idempotente).

-- 1) Extrato de créditos: novos motivos, valor pago (para o painel) e vencimento dos créditos de plano.
alter table public.studio_creditos drop constraint if exists studio_creditos_motivo_check;
alter table public.studio_creditos add constraint studio_creditos_motivo_check
  check (motivo in ('plano','pacote','teste','video','devolucao','ajuste','vencido','indicacao'));
alter table public.studio_creditos add column if not exists valor_centavos integer;
alter table public.studio_creditos add column if not exists expira_em timestamptz;
alter table public.studio_creditos add column if not exists vencimento_feito boolean not null default false;
create index if not exists studio_creditos_vence_idx on public.studio_creditos (expira_em) where expira_em is not null and not vencimento_feito;

-- 2) Assinatura: ciclo (mensal/anual), próxima entrega de créditos do anual e combinado com o chat.
alter table public.studio_assinaturas add column if not exists ciclo text not null default 'mensal';
alter table public.studio_assinaturas drop constraint if exists studio_assinaturas_ciclo_check;
alter table public.studio_assinaturas add constraint studio_assinaturas_ciclo_check check (ciclo in ('mensal','anual'));
alter table public.studio_assinaturas add column if not exists proxima_recarga timestamptz;
alter table public.studio_assinaturas add column if not exists combo boolean not null default false;

-- 3) Vídeos e trabalhos: agora a mesma tabela guarda clipes e as etapas internas (juntar, legenda, voz...).
alter table public.studio_videos drop constraint if exists studio_videos_creditos_check;
alter table public.studio_videos add constraint studio_videos_creditos_check check (creditos >= 0);
alter table public.studio_videos add column if not exists tipo text not null default 'clipe';
alter table public.studio_videos drop constraint if exists studio_videos_tipo_check;
alter table public.studio_videos add constraint studio_videos_tipo_check
  check (tipo in ('clipe','juntar','mixar','legenda','narracao','musica','cartao','reformatar'));
alter table public.studio_videos add column if not exists projeto_id uuid;
alter table public.studio_videos add column if not exists passo text;            -- etapa dentro do vídeo completo / "quadro" no continuar
alter table public.studio_videos add column if not exists grupo uuid;            -- comparar IAs: os dois clipes do mesmo pedido
alter table public.studio_videos add column if not exists origem_id uuid;        -- versão final / continuar / outro formato a partir de
alter table public.studio_videos add column if not exists imagem_path text;      -- foto enviada, guardada no armazenamento
alter table public.studio_videos add column if not exists arquivo_path text;     -- cópia do vídeo pronto no armazenamento
alter table public.studio_videos add column if not exists custo_usd numeric(10,4);
alter table public.studio_videos add column if not exists marca_aura boolean not null default false; -- vídeo de teste: tela final "Feito com Aura"
alter table public.studio_videos add column if not exists marca_id uuid;
alter table public.studio_videos add column if not exists lang text not null default 'pt';
create index if not exists studio_videos_projeto_idx on public.studio_videos (projeto_id);
create index if not exists studio_videos_pendentes_idx on public.studio_videos (status) where status in ('fila','gerando');

-- 4) Vídeo completo (projeto): roteiro em cenas + acabamento, montado em etapas.
create table if not exists public.studio_projetos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  titulo text not null check (char_length(titulo) <= 120),
  formato text not null,
  roteiro jsonb not null,           -- cenas: [{ocasiao, modelo, pedido, duracao, usaFoto, videoId}]
  extras jsonb not null,            -- {legenda, narracao, voz, musica, telaFinal}
  marca_id uuid,
  marca_aura boolean not null default false,
  lang text not null default 'pt',
  status text not null default 'gerando' check (status in ('gerando','montando','pronto','erro')),
  etapa text not null default 'cenas',
  base_url text,                    -- vídeo da etapa mais recente
  video_url text,
  arquivo_path text,
  creditos integer not null default 0,
  avisos jsonb not null default '[]'::jsonb,
  erro text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists studio_projetos_user_idx on public.studio_projetos (user_id, created_at desc);
alter table public.studio_projetos enable row level security;
drop policy if exists "studio_projetos_select_own" on public.studio_projetos;
create policy "studio_projetos_select_own" on public.studio_projetos for select using (auth.uid() = user_id);
revoke insert, update, delete on public.studio_projetos from anon, authenticated;

-- 5) Kit da marca (no plano Agência, uma marca por cliente).
create table if not exists public.studio_marcas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  nome text not null check (char_length(nome) between 1 and 60),
  contato text check (char_length(contato) <= 80),
  cor text not null default '#2563EB' check (cor ~ '^#[0-9A-Fa-f]{6}$'),
  cor2 text not null default '#0B1430' check (cor2 ~ '^#[0-9A-Fa-f]{6}$'),
  logo_path text,
  created_at timestamptz not null default now()
);
create index if not exists studio_marcas_user_idx on public.studio_marcas (user_id);
alter table public.studio_marcas enable row level security;
drop policy if exists "studio_marcas_select_own" on public.studio_marcas;
create policy "studio_marcas_select_own" on public.studio_marcas for select using (auth.uid() = user_id);
revoke insert, update, delete on public.studio_marcas from anon, authenticated;

-- 6) Perfil do Studio: código de indicação, quem indicou e aviso de vídeo pronto.
create table if not exists public.studio_perfil (
  user_id uuid primary key references auth.users(id) on delete cascade,
  codigo text not null unique check (codigo ~ '^[a-z0-9]{6,12}$'),
  indicado_por uuid references auth.users(id) on delete set null,
  indicacao_paga boolean not null default false,
  avisar boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.studio_perfil enable row level security;
drop policy if exists "studio_perfil_select_own" on public.studio_perfil;
create policy "studio_perfil_select_own" on public.studio_perfil for select using (auth.uid() = user_id);
revoke insert, update, delete on public.studio_perfil from anon, authenticated;

-- 7) Armazenamento: pasta privada "studio" (fotos enviadas, logos e cópias dos vídeos prontos).
--    Só o servidor lê e grava; o navegador recebe links assinados que valem 1 hora.
insert into storage.buckets (id, name, public, file_size_limit)
values ('studio', 'studio', false, 104857600)
on conflict (id) do nothing;

-- =====================================================================
-- Da migração 2026-12-13_studio_editor.sql
-- =====================================================================
-- Aura Studio: editor de vídeo (no navegador).
-- 1) Edições guardadas: o projeto do editor é um JSON (clipes, textos, legendas, áudios, logo).
create table if not exists public.studio_edicoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  titulo text not null default 'Meu vídeo' check (char_length(titulo) <= 80),
  formato text not null default '9:16' check (formato in ('9:16','16:9','1:1','4:5')),
  dados jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (pg_column_size(dados) < 1000000)
);
create index if not exists studio_edicoes_user_idx on public.studio_edicoes (user_id, updated_at desc);
alter table public.studio_edicoes enable row level security;
drop policy if exists "studio_edicoes_select_own" on public.studio_edicoes;
create policy "studio_edicoes_select_own" on public.studio_edicoes for select using (auth.uid() = user_id);
revoke insert, update, delete on public.studio_edicoes from anon, authenticated;

-- 2) Vídeo exportado do editor e guardado na galeria do Studio (não gasta créditos).
alter table public.studio_videos drop constraint if exists studio_videos_tipo_check;
alter table public.studio_videos add constraint studio_videos_tipo_check
  check (tipo in ('clipe','juntar','mixar','legenda','narracao','musica','cartao','reformatar','edicao','transcricao'));

-- =====================================================================
-- Da migração 2026-12-14_registros_acesso.sql
-- =====================================================================
-- Registros de acesso (Marco Civil da Internet, art. 15): IP, data e hora de cada entrada na conta,
-- guardados em sigilo por 6 meses e apagados depois pela rotina diária (/api/studio/rotina).
-- Sem "on delete cascade" de propósito: a lei manda guardar mesmo se a pessoa apagar a conta (LGPD, art. 16, I).
-- Só o servidor (chave de serviço) lê e grava; ninguém acessa pelo navegador.
create table if not exists public.registros_acesso (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  ip text not null check (char_length(ip) <= 64),
  navegador text check (char_length(navegador) <= 300),
  em timestamptz not null default now()
);
create index if not exists registros_acesso_em_idx on public.registros_acesso (em);
create index if not exists registros_acesso_user_idx on public.registros_acesso (user_id, em desc);
alter table public.registros_acesso enable row level security;
revoke all on public.registros_acesso from anon, authenticated;

-- =====================================================================
-- Da migração 2026-12-15_seguranca_banco.sql
-- =====================================================================
-- =====================================================================
-- AURA 1.6.1 — correções de segurança no banco (revisão de 2026-12-12)
-- Não apaga tabela nem linha. Pode rodar de novo sem problema.
-- =====================================================================

-- 1. Lista de espera: só o servidor grava (app/api/waitlist usa a chave de serviço).
--    Antes, a chave pública (anon) gravava direto em /rest/v1/waitlist: passava por cima do limite por IP,
--    do honeypot e da validação, e o erro de e-mail repetido (23505) dizia quem já estava na lista.
drop policy if exists "waitlist_insert_public" on public.waitlist;
revoke all on public.waitlist from anon, authenticated;

-- 2. Mensagens: o app nunca altera uma mensagem pelo navegador. Antes, a policy de update só conferia
--    user_id, e a pessoa conseguia mover a própria mensagem para a conversa de outra (trocando chat_id).
drop policy if exists "messages_update_own" on public.messages;
revoke update on public.messages from anon, authenticated;

-- 3. Feedback: o upsert do 👍/👎 faz update; o update agora também exige que a mensagem seja da pessoa
--    (antes dava para apontar message_id para a mensagem de outra conta).
drop policy if exists "feedback_update_own" on public.feedback;
create policy "feedback_update_own" on public.feedback for update
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (select 1 from public.messages m where m.id = message_id and m.user_id = auth.uid())
  );

-- =====================================================================
-- Da migração 2026-12-16_seguranca_studio.sql
-- =====================================================================
-- Aura Studio, correções de segurança (16/12/2026).
-- Rodar DEPOIS das migrações do Studio (2026-12-11, 2026-12-12, 2026-12-13). Pode rodar mais de uma vez (idempotente).

-- 1) Armazenamento "studio": só os tipos de arquivo que o Studio usa e no máximo 100 MB por arquivo.
--    O envio direto do navegador (editor/envio) declara tipo e tamanho; aqui o próprio armazenamento confere.
update storage.buckets
set allowed_mime_types = array[
      'video/mp4', 'video/quicktime', 'video/webm',
      'image/png', 'image/jpeg', 'image/jpg', 'image/webp',
      'audio/mpeg', 'audio/mp4', 'audio/x-m4a', 'audio/wav', 'audio/x-wav', 'audio/ogg', 'audio/webm'
    ],
    file_size_limit = 104857600
where id = 'studio';

-- 2) Vencimento de créditos de plano dentro da mesma trava da conta que o débito de vídeo usa
--    (gastar_creditos_studio): a conta do que sobrou e o débito "vencido" acontecem juntos, sem um vídeo no meio.
--    Conta como se os créditos mais antigos fossem gastos primeiro; pacote, teste, indicação e devolução nunca vencem.
--    Devolve quantos créditos venceram (0 se nada, ou se esta entrega já tinha sido vencida).
create or replace function public.vencer_creditos_studio(p_id bigint)
returns integer language plpgsql security definer set search_path = public as $$
declare
  g record;
  saldo integer;
  protegido integer;
  sobra integer;
begin
  select id, user_id, delta, created_at into g
    from public.studio_creditos
   where id = p_id and motivo = 'plano' and not vencimento_feito;
  if not found then return 0; end if;
  perform pg_advisory_xact_lock(hashtext('studio:' || g.user_id::text));
  -- Relê depois da trava: outra rotina pode ter vencido esta entrega enquanto esperava.
  perform 1 from public.studio_creditos where id = p_id and not vencimento_feito for update;
  if not found then return 0; end if;
  select coalesce(sum(delta), 0) into saldo from public.studio_creditos where user_id = g.user_id;
  select coalesce(sum(delta), 0) into protegido
    from public.studio_creditos
   where user_id = g.user_id and delta > 0
     and (created_at > g.created_at or motivo in ('pacote', 'teste', 'indicacao', 'devolucao'));
  sobra := greatest(0, least(g.delta, saldo - protegido));
  if sobra > 0 then
    insert into public.studio_creditos (user_id, delta, motivo, ref)
    values (g.user_id, -sobra, 'vencido', 'vencido:' || g.id)
    on conflict (ref) do nothing;
  end if;
  update public.studio_creditos set vencimento_feito = true where id = p_id;
  return sobra;
end;
$$;
revoke execute on function public.vencer_creditos_studio(bigint) from public, anon, authenticated;

-- 3) Vídeos: a conta logada lê os próprios vídeos, mas não as colunas internas
--    (custo em dólar, texto final mandado à IA, endereços e id da fila do fal, endpoint).
--    O servidor do Studio lê com a chave de serviço e não é afetado.
revoke select on public.studio_videos from anon, authenticated;
grant select (
  id, user_id, tipo, modelo, pedido, com_imagem, duracao, formato, som, creditos, status, video_url, erro,
  projeto_id, passo, grupo, origem_id, imagem_path, arquivo_path, marca_aura, marca_id, lang, created_at, updated_at
) on public.studio_videos to authenticated;

-- =====================================================================
-- Da migração 2026-12-17_seguranca_pagamentos.sql
-- =====================================================================
-- =====================================================================
-- AURA — segurança em pagamentos (Mercado Pago), exclusão de conta e WhatsApp (revisão de 2026-12-12)
-- Não apaga tabela nem linha. Pode rodar de novo sem problema.
-- Tabelas novas: só o servidor (chave de serviço) lê e grava; anon/authenticated não têm acesso.
-- =====================================================================

-- 1. Pagamentos do MP já processados pelo aviso (app/api/pagamentos/aviso).
--    Chave (payment_id, status): o mesmo aviso repetido não refaz nada; "approved" e depois "refunded"
--    são dois eventos diferentes. payer_id (cliente no MP) serve para barrar a autoindicação.
--    premiou_indicacao: este pagamento pagou o bônus de indicação (no estorno, o bônus é debitado).
create table if not exists public.pagamentos_mp (
  payment_id text not null check (char_length(payment_id) <= 64),
  status text not null check (char_length(status) <= 40),
  user_id uuid not null references auth.users(id) on delete cascade,
  produto text not null check (char_length(produto) <= 40),
  payer_id text check (char_length(payer_id) <= 64),
  premiou_indicacao boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (payment_id, status)
);
create index if not exists pagamentos_mp_user_idx on public.pagamentos_mp (user_id);
create index if not exists pagamentos_mp_payer_idx on public.pagamentos_mp (payer_id) where payer_id is not null;
alter table public.pagamentos_mp enable row level security;
revoke all on public.pagamentos_mp from anon, authenticated;

-- 2. Toda assinatura no cartão (preapproval) criada para a conta, inclusive as que ainda não foram autorizadas.
--    Ao excluir a conta, todas as que não estão canceladas são canceladas no MP antes (app/api/account/delete).
create table if not exists public.assinaturas_mp (
  preapproval_id text primary key check (char_length(preapproval_id) <= 64),
  user_id uuid not null references auth.users(id) on delete cascade,
  produto text not null check (char_length(produto) <= 40),
  status text not null default 'pending' check (char_length(status) <= 40),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists assinaturas_mp_user_idx on public.assinaturas_mp (user_id);
alter table public.assinaturas_mp enable row level security;
revoke all on public.assinaturas_mp from anon, authenticated;

-- 3. Qual pagamento ativou o plano atual: no estorno/chargeback, só esse pagamento derruba o plano.
alter table public.subscriptions add column if not exists ultimo_pagamento_id text;
alter table public.studio_assinaturas add column if not exists ultimo_pagamento_id text;

-- 4. Tentativas erradas de código do WhatsApp ("AURA XXXXXXXX"), contadas no banco (vale para todas as instâncias).
--    chave = HMAC do número de origem (o número não fica gravado aqui). Linhas com mais de 1 dia são apagadas pelo próprio aviso.
create table if not exists public.whatsapp_tentativas (
  id bigint generated always as identity primary key,
  chave text not null check (char_length(chave) <= 80),
  created_at timestamptz not null default now()
);
create index if not exists whatsapp_tentativas_chave_idx on public.whatsapp_tentativas (chave, created_at);
create index if not exists whatsapp_tentativas_quando_idx on public.whatsapp_tentativas (created_at);
alter table public.whatsapp_tentativas enable row level security;
revoke all on public.whatsapp_tentativas from anon, authenticated;

-- O código do WhatsApp agora tem 8 caracteres (letras e números, sem 0/O/1/I).
comment on column public.whatsapp_vinculos.codigo is 'Código de 8 caracteres (A-Z e 2-9, sem 0/O/1/I), vale 15 minutos';

-- =====================================================================
-- Da migração 2026-12-18_seguranca_chat.sql
-- =====================================================================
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

-- ===== Aura Code (igual a migrations/2026-12-21_aura_code.sql) =====
-- Só o servidor (chave de serviço) grava; cada pessoa lê só os próprios projetos.
--  - arquivos: rascunho atual { "index.html": "...", "css/estilo.css": "..." }
--  - conversa: últimas mensagens (pedido, resposta, arquivos mudados) para a IA lembrar do projeto
--  - chave: segredo da prévia (/s/r_<chave>/), nunca listado em lugar público
--  - slug + publicado: cópia congelada no momento de publicar (/s/<slug>/); editar o rascunho não muda o site no ar
create table if not exists public.code_projetos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  nome text not null check (char_length(nome) between 1 and 80),
  arquivos jsonb not null default '{}'::jsonb,
  conversa jsonb not null default '[]'::jsonb,
  chave text not null unique,
  slug text unique check (slug ~ '^[a-z0-9][a-z0-9-]{2,40}$'),
  publicado jsonb,
  publicado_em timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists code_projetos_user_idx on public.code_projetos (user_id, updated_at desc);
alter table public.code_projetos enable row level security;
drop policy if exists "code_projetos_select_own" on public.code_projetos;
create policy "code_projetos_select_own" on public.code_projetos for select using (auth.uid() = user_id);
revoke insert, update, delete on public.code_projetos from anon, authenticated;

-- "Servidor" dos sistemas: coleções de registros de cada projeto (agenda, pedidos, tarefas, contatos...).
-- Os sites publicados leem e gravam por /api/code/dados/<token>/<coleção>, sempre pelo servidor, com limites.
create table if not exists public.code_dados (
  id uuid primary key default gen_random_uuid(),
  projeto_id uuid not null references public.code_projetos(id) on delete cascade,
  colecao text not null check (colecao ~ '^[a-z0-9_-]{1,40}$'),
  dados jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists code_dados_colecao_idx on public.code_dados (projeto_id, colecao, created_at desc);
alter table public.code_dados enable row level security;
revoke select, insert, update, delete on public.code_dados from anon, authenticated;

-- O custo da IA do Aura Code entra no mesmo registro do chat (e na mesma cota do plano).
alter table public.model_requests drop constraint if exists model_requests_kind_check;
alter table public.model_requests add constraint model_requests_kind_check
  check (kind in ('chat','compare','synthesis','divergencia','whatsapp','code'));

-- ===== Imagens do Studio (igual a migrations/2026-12-19_studio_imagens.sql) =====
-- Imagens do Studio (Nano Banana Pro e Nano Banana, pelo fal.ai). Rodar depois de 2026-12-11_aura_studio.sql.
-- Só o servidor (chave de serviço) grava; cada pessoa lê só as próprias. Os arquivos ficam no balde "studio",
-- em <user_id>/imagens/<id>-<n>.png, e saem por link assinado.
create table if not exists public.studio_imagens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  modelo text not null check (modelo in ('nano-banana-pro','nano-banana')),
  acao text not null default 'criar' check (acao in ('criar','editar')),
  pedido text not null check (char_length(pedido) <= 1500),
  formato text not null,
  resolucao text not null default '1K' check (resolucao in ('1K','2K','4K')),
  quantidade integer not null check (quantidade between 1 and 4),
  creditos integer not null check (creditos > 0),
  arquivos text[] not null default '{}',
  referencias text[] not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists studio_imagens_user_idx on public.studio_imagens (user_id, created_at desc);
alter table public.studio_imagens enable row level security;
drop policy if exists "studio_imagens_select_own" on public.studio_imagens;
create policy "studio_imagens_select_own" on public.studio_imagens for select using (auth.uid() = user_id);
revoke insert, update, delete on public.studio_imagens from anon, authenticated;

-- ===== Créditos do Studio no plano (igual a migrations/2026-12-20_creditos_no_plano.sql) =====
-- Créditos do Studio inclusos nos planos Pro e Business (1.11.0).
-- No plano anual, os créditos do mês seguinte entram em proxima_recarga (rotina diária /api/studio/rotina).
alter table public.subscriptions add column if not exists proxima_recarga timestamptz;
create index if not exists subscriptions_recarga_idx on public.subscriptions (proxima_recarga) where proxima_recarga is not null;

-- ===== Recursos para empresas (igual a migrations/2026-12-22_empresas.sql) =====
-- Recursos para empresas (1.18.0): instruções da empresa, quadro de tarefas e IA que transforma texto em tarefas.
-- Tudo é lido e gravado só pelo servidor (chave de serviço), como a equipe.

-- Instruções da empresa: tom de voz e regras que valem em todas as conversas de quem está na equipe.
alter table public.equipes add column if not exists instrucoes text check (instrucoes is null or char_length(instrucoes) <= 4000);

-- Quadro de tarefas. Com equipe: equipe_id preenchido e todos da equipe veem. Sem equipe: só o dono vê.
create table if not exists public.tarefas (
  id uuid primary key default gen_random_uuid(),
  equipe_id uuid references public.equipes(id) on delete cascade,
  dono uuid not null references auth.users(id) on delete cascade,      -- quem criou
  titulo text not null check (char_length(titulo) between 1 and 200),
  descricao text check (descricao is null or char_length(descricao) <= 2000),
  responsavel text check (responsavel is null or char_length(responsavel) <= 200),
  status text not null default 'a_fazer' check (status in ('a_fazer','fazendo','feito')),
  prioridade text not null default 'media' check (prioridade in ('baixa','media','alta')),
  area text check (area is null or char_length(area) <= 40),             -- ex.: tráfego pago, conteúdo, comercial
  prazo date,
  origem text not null default 'manual' check (origem in ('manual','ia')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists tarefas_equipe_idx on public.tarefas (equipe_id, status, created_at desc);
create index if not exists tarefas_dono_idx on public.tarefas (dono, created_at desc) where equipe_id is null;
alter table public.tarefas enable row level security;
revoke select, insert, update, delete on public.tarefas from anon, authenticated;

-- Custo da IA que lê um texto e sugere tarefas entra na mesma cota do chat.
alter table public.model_requests drop constraint if exists model_requests_kind_check;
alter table public.model_requests add constraint model_requests_kind_check
  check (kind in ('chat','compare','synthesis','divergencia','whatsapp','code','tarefas'));

-- =====================================================================
-- Da migração 2026-12-23_admin_api.sql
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
