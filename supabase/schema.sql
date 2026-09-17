-- =====================================================================
-- AURA — Supabase schema (run once in Supabase > SQL Editor)
-- Tables: profiles, chats, messages, model_requests, usage, subscriptions,
--         feedback, waitlist. Row Level Security: every user sees only their rows.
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
