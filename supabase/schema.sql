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

-- ===== Aura Atelier (igual a migrations/2026-12-25_atelier.sql) =====
--  - painel_hash: senha da área do dono no site publicado (scrypt; nunca volta para o navegador)
--  - code_versoes: histórico do projeto, para voltar a qualquer momento. Só o servidor lê e grava.
alter table public.code_projetos add column if not exists painel_hash text;

create table if not exists public.code_versoes (
  id uuid primary key default gen_random_uuid(),
  projeto_id uuid not null references public.code_projetos(id) on delete cascade,
  titulo text not null check (char_length(titulo) between 1 and 140),
  arquivos jsonb not null,
  favorita boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists code_versoes_projeto_idx on public.code_versoes (projeto_id, created_at desc);
alter table public.code_versoes enable row level security;
revoke select, insert, update, delete on public.code_versoes from anon, authenticated;

-- ===== Conexões (igual a migrations/2026-12-27_conexoes.sql) =====
-- Aura: conexões com serviços de fora (Brevo, Notion, Canva...). Segredos (tokens e chaves) ficam cifrados pelo
-- servidor (AES-256-GCM); a tabela só é lida e gravada pelo servidor (chave de serviço), nunca pelo navegador.
create table if not exists public.conexoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  servico text not null check (servico ~ '^[a-z0-9-]{2,30}$'),
  nome text not null default '' check (length(nome) <= 120),
  url text check (url is null or length(url) <= 500),
  segredo text check (segredo is null or length(segredo) <= 60000),
  estado text not null default 'pendente' check (estado in ('pendente', 'ok', 'erro')),
  estado_login text unique,
  criado timestamptz not null default now(),
  atualizado timestamptz not null default now()
);
create index if not exists conexoes_user_idx on public.conexoes (user_id);
alter table public.conexoes enable row level security;
revoke all on public.conexoes from anon, authenticated;

-- ===== Aura Atelier: mídia (igual a migrations/2026-12-26_atelier_midia.sql) =====
-- Aura Atelier: vídeos, áudios e documentos dos sites (armazenamento privado "code", até 50 MB por arquivo).
-- Só o servidor lê e grava; o navegador envia com endereço de uso único e o site recebe links assinados de 1 hora.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('code', 'code', false, 52428800, array[
  'video/mp4', 'video/webm', 'video/quicktime',
  'audio/mpeg', 'audio/mp4', 'audio/wav', 'audio/ogg',
  'application/pdf', 'text/csv', 'image/gif',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation'
])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- O custo da IA do Aura Code entra no mesmo registro do chat (e na mesma cota do plano).
alter table public.model_requests drop constraint if exists model_requests_kind_check;
alter table public.model_requests add constraint model_requests_kind_check
  check (kind in ('chat','compare','synthesis','divergencia','whatsapp','code'));

-- Da migração 2026-12-19_studio_imagens.sql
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

-- Da migração 2026-12-20_creditos_no_plano.sql
-- Créditos do Studio inclusos nos planos Pro e Business (1.11.0).
-- No plano anual, os créditos do mês seguinte entram em proxima_recarga (rotina diária /api/studio/rotina).
alter table public.subscriptions add column if not exists proxima_recarga timestamptz;
create index if not exists subscriptions_recarga_idx on public.subscriptions (proxima_recarga) where proxima_recarga is not null;

-- Da migração 2026-12-22_empresas.sql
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
-- Da migração 2026-12-23_seguranca_2fa_pagamentos.sql
-- =====================================================================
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

-- =====================================================================
-- Da migração 2026-12-24_afiliados.sql
-- =====================================================================
-- Aura 2.4.0: programa de afiliados
-- Quem entra ganha um link (/?ref=codigo). Quem chega pelo link e assina gera comissão para o afiliado; o repasse é por Pix,
-- feito pela Aura e marcado no painel. As regras (porcentagem, prazo, mínimo) ficam em lib/afiliados.ts.
-- Pode rodar mais de uma vez. Rode depois da 2026-12-23.
-- =====================================================================

create table if not exists public.afiliados (
  user_id uuid primary key references auth.users(id) on delete cascade,
  codigo text not null unique check (codigo ~ '^[a-z0-9]{4,20}$'),
  status text not null default 'ativo' check (status in ('ativo','bloqueado')),
  pix_tipo text check (pix_tipo in ('cpf','cnpj','email','telefone','aleatoria')),
  pix_chave text check (char_length(pix_chave) <= 100),
  cliques integer not null default 0,
  regras_aceitas_em timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- Quem chegou por quem. Uma pessoa só tem um afiliado, e ele não muda.
create table if not exists public.afiliado_indicacoes (
  indicado uuid primary key references auth.users(id) on delete cascade,
  afiliado uuid not null references public.afiliados(user_id) on delete cascade,
  created_at timestamptz not null default now(),
  check (indicado <> afiliado)
);
create index if not exists afiliado_indicacoes_afiliado_idx on public.afiliado_indicacoes (afiliado);

-- Uma linha por pagamento. Valor negativo = desconto de uma comissão já paga cujo pagamento foi devolvido.
create table if not exists public.afiliado_comissoes (
  id bigint generated always as identity primary key,
  afiliado uuid not null references public.afiliados(user_id) on delete cascade,
  indicado uuid references auth.users(id) on delete set null,
  payment_id text not null unique,
  pago_centavos integer not null,
  centavos integer not null,
  status text not null default 'pendente' check (status in ('pendente','paga','cancelada')),
  libera_em timestamptz not null,
  paga_em timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists afiliado_comissoes_afiliado_idx on public.afiliado_comissoes (afiliado, status);

-- Só o servidor lê e grava (a tela recebe tudo pela rota /api/afiliados): a chave Pix nunca fica ao alcance do navegador de outra pessoa.
alter table public.afiliados enable row level security;
alter table public.afiliado_indicacoes enable row level security;
alter table public.afiliado_comissoes enable row level security;
revoke all on public.afiliados, public.afiliado_indicacoes, public.afiliado_comissoes from anon, authenticated;

create or replace function public.contar_clique_afiliado(p_codigo text)
returns void language sql security definer set search_path = public as $$
  update public.afiliados set cliques = cliques + 1 where codigo = p_codigo and status = 'ativo';
$$;

-- Marca como pago tudo o que já está liberado. p_total é o valor que a pessoa viu na tela (e pagou por Pix): se mudou
-- nesse meio-tempo, nada é marcado. Respostas: 'pago' | 'mudou' | 'minimo'.
create or replace function public.pagar_afiliado(p_afiliado uuid, p_total integer, p_minimo integer)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_total integer;
  v_agora timestamptz := now();
begin
  perform 1 from public.afiliados where user_id = p_afiliado for update;
  perform 1 from public.afiliado_comissoes where afiliado = p_afiliado and status = 'pendente' for update;
  select coalesce(sum(centavos), 0) into v_total from public.afiliado_comissoes
   where afiliado = p_afiliado and status = 'pendente' and libera_em <= v_agora;
  if v_total <> p_total then return 'mudou'; end if;
  if v_total < p_minimo then return 'minimo'; end if;
  update public.afiliado_comissoes set status = 'paga', paga_em = v_agora
   where afiliado = p_afiliado and status = 'pendente' and libera_em <= v_agora;
  return 'pago';
end;
$$;

-- As duas funções de pagamento da 2026-12-23, agora com a comissão dentro da mesma transação.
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

  insert into public.pagamentos_mp (payment_id, status, user_id, produto, payer_id) values (p_payment, p_status, p_user, p_produto, p_payer);
  return 'desfeito';
end;
$$;

do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as assinatura from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname in ('aplicar_pagamento','estornar_pagamento','contar_clique_afiliado','pagar_afiliado')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.assinatura);
    execute format('grant execute on function %s to service_role', f.assinatura);
  end loop;
end $$;

-- ===== Aura Code: créditos (2026-12-28_creditos_code.sql)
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


-- Site pelo WhatsApp (2.11.0): o vínculo guarda o site em que a pessoa está mexendo por mensagem ou áudio.
alter table public.whatsapp_vinculos add column if not exists code_projeto uuid references public.code_projetos(id) on delete set null;
alter table public.whatsapp_vinculos add column if not exists code_projeto_em timestamptz;

-- ===== 2026-12-30_afiliados_modelos.sql =====
-- =====================================================================
-- Aura 2.12.0: afiliados com dois modelos de comissão (CPA e RevShare), híbrido para parceiros aprovados, cupom próprio,
-- proteção contra fraude, ranking do mês e alertas para o painel de administração.
-- Os valores ficam na tabela afiliado_regras, para o Guilherme mudar pelo painel sem mexer no código.
-- Pode rodar mais de uma vez. Rode depois da 2026-12-29.
-- =====================================================================

-- Valores por tipo de plano. "empresa" = Business com 10 pessoas ou mais (já tem desconto por pessoa).
-- cpa_centavos: valor fixo, uma vez, quando o indicado paga pela primeira vez (no Business, por pessoa).
-- revshare_pct: porcentagem de cada pagamento, durante revshare_meses.
-- hibrido_*: só para afiliados com hibrido_aprovado: uma fração do CPA no primeiro pagamento mais uma porcentagem menor.
create table if not exists public.afiliado_regras (
  plano text primary key check (plano in ('pro','business','empresa')),
  cpa_centavos integer not null check (cpa_centavos between 0 and 100000),
  revshare_pct numeric(5,2) not null check (revshare_pct between 0 and 50),
  revshare_meses integer not null default 12 check (revshare_meses between 1 and 36),
  hibrido_cpa_fracao numeric(4,3) not null default 0.5 check (hibrido_cpa_fracao between 0 and 1),
  hibrido_pct numeric(5,2) not null check (hibrido_pct between 0 and 50),
  updated_at timestamptz not null default now()
);
-- Padrão seguro: as porcentagens que cabem no lucro do pior caso (as mesmas da 2.4.0). Subir pelo painel só depois de
-- conferir a conta (node scripts/precificacao-planos.mjs).
insert into public.afiliado_regras (plano, cpa_centavos, revshare_pct, hibrido_pct) values
  ('pro', 3000, 10, 5),
  ('business', 5000, 10, 5),
  ('empresa', 5000, 5, 3)
on conflict (plano) do nothing;

alter table public.afiliados add column if not exists modelo text not null default 'revshare';
do $$ begin
  alter table public.afiliados add constraint afiliados_modelo_check check (modelo in ('revshare','cpa','hibrido'));
exception when duplicate_object then null; end $$;
-- O híbrido só vale para parceiros aprovados pelo Guilherme no painel.
alter table public.afiliados add column if not exists hibrido_aprovado boolean not null default false;
-- Valores próprios de um afiliado (vazio = usa afiliado_regras). Mudados só pelo painel.
alter table public.afiliados add column if not exists cpa_centavos integer check (cpa_centavos between 0 and 100000);
alter table public.afiliados add column if not exists revshare_pct numeric(5,2) check (revshare_pct between 0 and 50);
-- Cupom: o próprio código em maiúsculas, ou outro escolhido (ex.: GUILHERME10). Atribui a venda mesmo sem o link.
alter table public.afiliados add column if not exists cupom text;
do $$ begin
  alter table public.afiliados add constraint afiliados_cupom_check check (cupom ~ '^[A-Z0-9]{4,20}$');
exception when duplicate_object then null; end $$;
create unique index if not exists afiliados_cupom_idx on public.afiliados (cupom) where cupom is not null;
-- Aparelho de quem é o afiliado (resumo de IP + navegador, nunca o IP em si): barra autoindicação no mesmo aparelho.
alter table public.afiliados add column if not exists aparelho text;
-- Suspeita marcada pelo sistema (muitas contas do mesmo aparelho) ou pelo painel.
alter table public.afiliados add column if not exists suspeito boolean not null default false;
alter table public.afiliados add column if not exists motivo_suspeita text check (char_length(motivo_suspeita) <= 300);

alter table public.afiliado_indicacoes add column if not exists via text not null default 'link';
do $$ begin
  alter table public.afiliado_indicacoes add constraint afiliado_indicacoes_via_check check (via in ('link','cupom'));
exception when duplicate_object then null; end $$;
alter table public.afiliado_indicacoes add column if not exists aparelho text;
create index if not exists afiliado_indicacoes_aparelho_idx on public.afiliado_indicacoes (afiliado, aparelho, created_at);

-- Que tipo de comissão gerou cada linha (as antigas são todas revshare).
alter table public.afiliado_comissoes add column if not exists tipo text not null default 'revshare';
do $$ begin
  alter table public.afiliado_comissoes add constraint afiliado_comissoes_tipo_check check (tipo in ('revshare','cpa','hibrido','desconto'));
exception when duplicate_object then null; end $$;

alter table public.afiliado_regras enable row level security;
revoke all on public.afiliado_regras from anon, authenticated;

-- Desconto de devolução (valor negativo, criado por estornar_pagamento) ganha o tipo certo sozinho.
create or replace function public.tipo_comissao_desconto()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.centavos < 0 then new.tipo := 'desconto'; end if;
  return new;
end;
$$;
drop trigger if exists afiliado_comissoes_desconto on public.afiliado_comissoes;
create trigger afiliado_comissoes_desconto before insert on public.afiliado_comissoes
  for each row execute function public.tipo_comissao_desconto();

-- O tipo (revshare, cpa, hibrido) é só um rótulo para o painel: aplicar_pagamento grava a comissão com o valor certo e,
-- logo depois, lib/pagamentos.ts chama marcar_tipo_comissao. Assim a função grande de pagamento não precisa ser reescrita.
create or replace function public.marcar_tipo_comissao(p_payment text, p_tipo text)
returns void language sql security definer set search_path = public as $$
  update public.afiliado_comissoes set tipo = p_tipo where payment_id = p_payment and p_tipo in ('revshare','cpa','hibrido');
$$;
revoke all on function public.marcar_tipo_comissao(text, text) from public, anon, authenticated;

-- Ranking do mês: quem trouxe mais assinantes (comissões não canceladas criadas no mês). Só o código aparece.
create or replace function public.afiliado_ranking(p_inicio timestamptz, p_fim timestamptz, p_limite integer default 10)
returns table (codigo text, assinantes bigint)
language sql stable security definer set search_path = public as $$
  select a.codigo, count(distinct c.indicado) as assinantes
    from public.afiliado_comissoes c join public.afiliados a on a.user_id = c.afiliado
   where c.created_at >= p_inicio and c.created_at < p_fim and c.status <> 'cancelada' and c.centavos > 0 and a.status = 'ativo'
   group by a.codigo
   order by assinantes desc, min(c.created_at)
   limit least(greatest(p_limite, 1), 50);
$$;
revoke all on function public.afiliado_ranking(timestamptz, timestamptz, integer) from public, anon, authenticated;

-- Alertas para o painel: muita devolução ou cancelamento nos últimos 90 dias, ou suspeita marcada.
create or replace view public.afiliado_alertas with (security_invoker = true) as
select a.user_id, a.codigo, a.suspeito, a.motivo_suspeita,
       count(c.*) filter (where c.centavos > 0) as comissoes_90d,
       count(c.*) filter (where c.centavos > 0 and c.status = 'cancelada') as canceladas_90d,
       round(100.0 * count(c.*) filter (where c.centavos > 0 and c.status = 'cancelada') / nullif(count(c.*) filter (where c.centavos > 0), 0)) as pct_canceladas
  from public.afiliados a
  left join public.afiliado_comissoes c on c.afiliado = a.user_id and c.created_at > now() - interval '90 days'
 group by a.user_id
having a.suspeito
    or (count(c.*) filter (where c.centavos > 0 and c.status = 'cancelada') >= 3
        and count(c.*) filter (where c.centavos > 0 and c.status = 'cancelada') * 100 >= 30 * count(c.*) filter (where c.centavos > 0));
revoke all on public.afiliado_alertas from anon, authenticated;

-- Lista de espera do pré-lançamento: guarda o código do afiliado do link, quando houver.
alter table public.waitlist add column if not exists afiliado_codigo text check (afiliado_codigo ~ '^[a-z0-9]{4,20}$');
create index if not exists waitlist_afiliado_idx on public.waitlist (afiliado_codigo) where afiliado_codigo is not null;

-- Central de atendimento (2.13.0): chamados abertos pela pessoa no app; a equipe responde pelo painel (service role).
create table if not exists public.chamados (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  assunto text not null check (assunto in ('cancelamento','reembolso','pagamento','problema','duvida','outro')),
  mensagem text not null check (char_length(mensagem) between 5 and 2000),
  conversa jsonb not null default '[]'::jsonb check (jsonb_typeof(conversa) = 'array' and pg_column_size(conversa) <= 16000),
  status text not null default 'aberto' check (status in ('aberto','respondido','fechado')),
  resposta text check (resposta is null or char_length(resposta) <= 4000),
  respondido_em timestamptz,
  criado_em timestamptz not null default now()
);
create index if not exists chamados_user_idx on public.chamados (user_id, criado_em desc);
create index if not exists chamados_abertos_idx on public.chamados (criado_em) where status = 'aberto';

alter table public.chamados enable row level security;
-- A pessoa vê e abre só os próprios chamados; não edita nem apaga (a resposta é só da equipe).
drop policy if exists chamados_ler_proprios on public.chamados;
create policy chamados_ler_proprios on public.chamados for select to authenticated using (user_id = auth.uid());
drop policy if exists chamados_abrir_proprios on public.chamados;
create policy chamados_abrir_proprios on public.chamados for insert to authenticated
  with check (user_id = auth.uid() and status = 'aberto' and resposta is null and respondido_em is null);
revoke all on public.chamados from anon;
revoke update, delete on public.chamados from authenticated;

-- Botão de cancelar assinatura (2.14.0): a pessoa cancela a renovação e continua com o plano até o fim do período pago.
alter table public.subscriptions add column if not exists cancela_no_fim boolean not null default false;
alter table public.subscriptions add column if not exists cancelado_em timestamptz;
alter table public.studio_assinaturas add column if not exists cancela_no_fim boolean not null default false;
alter table public.studio_assinaturas add column if not exists cancelado_em timestamptz;

-- Pagamento novo ou assinatura nova no cartão desfaz o aviso de cancelamento (a pessoa voltou a assinar).
create or replace function public.reabrir_assinatura() returns trigger language plpgsql as $$
begin
  if new.cancela_no_fim and (
    new.ultimo_pagamento_id is distinct from old.ultimo_pagamento_id
    or (new.provider_subscription_id is not null and new.provider_subscription_id is distinct from old.provider_subscription_id)
  ) then
    new.cancela_no_fim := false;
    new.cancelado_em := null;
  end if;
  return new;
end $$;
drop trigger if exists subscriptions_reabrir on public.subscriptions;
create trigger subscriptions_reabrir before update on public.subscriptions for each row execute function public.reabrir_assinatura();
drop trigger if exists studio_assinaturas_reabrir on public.studio_assinaturas;
create trigger studio_assinaturas_reabrir before update on public.studio_assinaturas for each row execute function public.reabrir_assinatura();

-- =====================================================================
-- Da migração 2027-01-02_central_empresa.sql
-- =====================================================================
-- Central da empresa (2.17.0): setores por tipo de empresa (estoque, vendas, financeiro, unidades, agência, atendimento, pessoas).
-- Um motor só: cada setor guarda registros com os campos em jsonb (lib/empresa-setores.ts diz quais campos cada um tem).
-- Com equipe (Business/Empresa) todos da equipe usam a mesma central; sem equipe, é só da pessoa.
-- Tudo passa pelo servidor com a chave de serviço; o navegador não lê nem grava direto. Pode rodar de novo (idempotente).

create table if not exists public.empresa_config (
  id uuid primary key default gen_random_uuid(),
  equipe_id uuid unique references public.equipes(id) on delete cascade,
  dono uuid not null references auth.users(id) on delete cascade,
  perfil text not null default 'outro' check (perfil in ('franquias','agencia','comercio','servicos','industria','outro')),
  setores text[] not null default array['vendas','financeiro','atendimento'],
  -- Pessoas da equipe que só veem e mexem nos registros da própria unidade (e-mail → nome da unidade).
  restricoes jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create unique index if not exists empresa_config_pessoal_idx on public.empresa_config (dono) where equipe_id is null;
alter table public.empresa_config enable row level security;
revoke all on public.empresa_config from anon, authenticated;

create table if not exists public.empresa_registros (
  id uuid primary key default gen_random_uuid(),
  equipe_id uuid references public.equipes(id) on delete cascade,
  dono uuid not null references auth.users(id) on delete cascade,
  setor text not null check (setor in ('estoque','vendas','financeiro','unidades','agencia','atendimento','pessoas')),
  tipo text not null check (char_length(tipo) between 1 and 30),
  dados jsonb not null default '{}'::jsonb check (pg_column_size(dados) <= 16000),
  unidade text check (unidade is null or char_length(unidade) <= 120),
  criado_por uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists empresa_registros_equipe_idx on public.empresa_registros (equipe_id, setor, updated_at desc);
create index if not exists empresa_registros_dono_idx on public.empresa_registros (dono, setor, updated_at desc) where equipe_id is null;
alter table public.empresa_registros enable row level security;
revoke all on public.empresa_registros from anon, authenticated;

-- O assistente de cada setor entra na mesma cota do chat.
alter table public.model_requests drop constraint if exists model_requests_kind_check;
alter table public.model_requests add constraint model_requests_kind_check
  check (kind in ('chat','compare','synthesis','divergencia','whatsapp','code','tarefas','empresa'));

-- =====================================================================
-- Da migração 2027-01-03_franquias_relatorios_suporte.sql
-- =====================================================================
-- Central da empresa 2.21.0 (pedido do Gui em 26/12): setores novos, relatório automático de tráfego para cada
-- franqueado (link próprio, só a unidade dele) e link de suporte da rede (a Aura responde pela base da franqueadora).
-- Tudo passa pelo servidor com a chave de serviço; o navegador não lê nem grava direto. Pode rodar de novo (idempotente).

alter table public.empresa_registros drop constraint if exists empresa_registros_setor_check;
alter table public.empresa_registros add constraint empresa_registros_setor_check
  check (setor in ('estoque','vendas','financeiro','unidades','agencia','atendimento','pessoas',
                   'trafego','pre_vendas','pos_vendas','suporte_rede','engenharia','desenvolvimento','diretoria'));

-- Relatório do mês fechado gerado sozinho no dia 1 (rotina diária) e link de suporte da rede.
alter table public.empresa_config add column if not exists relatorio_auto boolean not null default false;
alter table public.empresa_config add column if not exists suporte_token text unique
  check (suporte_token is null or suporte_token ~ '^[A-Za-z0-9_-]{24,64}$');

create table if not exists public.empresa_relatorios (
  id uuid primary key default gen_random_uuid(),
  equipe_id uuid references public.equipes(id) on delete cascade,
  dono uuid not null references auth.users(id) on delete cascade,
  unidade text not null check (char_length(unidade) between 1 and 120),
  mes text not null check (mes ~ '^\d{4}-\d{2}$'),
  -- Só os números desta unidade, a mediana e a posição na rede (nunca os números de outra unidade).
  dados jsonb not null check (pg_column_size(dados) <= 30000),
  token text not null unique check (token ~ '^[A-Za-z0-9_-]{24,64}$'),
  automatico boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index if not exists empresa_relatorios_equipe_idx on public.empresa_relatorios (equipe_id, unidade, mes) where equipe_id is not null;
create unique index if not exists empresa_relatorios_pessoal_idx on public.empresa_relatorios (dono, unidade, mes) where equipe_id is null;
alter table public.empresa_relatorios enable row level security;
revoke all on public.empresa_relatorios from anon, authenticated;
