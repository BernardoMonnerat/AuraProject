-- =====================================================================
-- AURA — security hardening (run once in Supabase > SQL Editor)
-- Non-destructive: no table is dropped, no row is deleted. Safe to re-run.
-- =====================================================================

-- 1. Ownership through relations (IDOR/BOLA)
--    A message must belong to a chat the same user owns; feedback must point at a message the user owns.
drop policy if exists "messages_all_own" on public.messages;
drop policy if exists "messages_select_own" on public.messages;
create policy "messages_select_own" on public.messages for select
  using (auth.uid() = user_id);
drop policy if exists "messages_insert_own" on public.messages;
create policy "messages_insert_own" on public.messages for insert
  with check (
    auth.uid() = user_id
    and exists (select 1 from public.chats c where c.id = chat_id and c.user_id = auth.uid())
  );
drop policy if exists "messages_update_own" on public.messages;
create policy "messages_update_own" on public.messages for update
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "messages_delete_own" on public.messages;
create policy "messages_delete_own" on public.messages for delete
  using (auth.uid() = user_id);

drop policy if exists "feedback_all_own" on public.feedback;
drop policy if exists "feedback_select_own" on public.feedback;
create policy "feedback_select_own" on public.feedback for select
  using (auth.uid() = user_id);
drop policy if exists "feedback_insert_own" on public.feedback;
create policy "feedback_insert_own" on public.feedback for insert
  with check (
    auth.uid() = user_id
    and exists (select 1 from public.messages m where m.id = message_id and m.user_id = auth.uid())
  );
drop policy if exists "feedback_update_own" on public.feedback;
create policy "feedback_update_own" on public.feedback for update
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "feedback_delete_own" on public.feedback;
create policy "feedback_delete_own" on public.feedback for delete
  using (auth.uid() = user_id);

-- 2. The ledger cannot be edited by clients (only inserted for their own id, only read).
--    The server updates rows through the service role. Values can never be negative,
--    so a client inserting its own rows can only ever reduce its own quota.
drop policy if exists "model_requests_update_own" on public.model_requests;

alter table public.model_requests drop constraint if exists model_requests_status_check;
alter table public.model_requests
  add constraint model_requests_status_check check (status in ('pending','ok','error'));
alter table public.model_requests drop constraint if exists model_requests_nonnegative;
alter table public.model_requests
  add constraint model_requests_nonnegative check (
    coalesce(prompt_tokens, 0) >= 0
    and coalesce(completion_tokens, 0) >= 0
    and coalesce(estimated_cost, 0) >= 0
    and coalesce(latency_ms, 0) >= 0
  );
create index if not exists model_requests_user_status_idx on public.model_requests (user_id, status, created_at desc);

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

-- 4. Usage rollup: count a request when it becomes 'ok' (insert or pending→ok update); sum tokens/cost either way.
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

-- 5. Nobody but the trigger writes usage or subscriptions from a client session (explicit, even though no policy existed).
revoke insert, update, delete on public.usage from anon, authenticated;
revoke insert, update, delete on public.subscriptions from anon, authenticated;
revoke all on public.waitlist from anon, authenticated;
grant insert on public.waitlist to anon, authenticated;
