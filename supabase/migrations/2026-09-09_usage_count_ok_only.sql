-- Run this in the Supabase SQL Editor if you applied schema.sql before 2026-09-09.
-- Failed/stopped requests no longer consume the user's daily quota.
create or replace function public.bump_usage()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.usage (user_id, day, requests, prompt_tokens, completion_tokens, estimated_cost)
  values (
    new.user_id,
    (new.created_at at time zone 'utc')::date,
    (case when new.status = 'ok' then 1 else 0 end),
    coalesce(new.prompt_tokens, 0),
    coalesce(new.completion_tokens, 0),
    coalesce(new.estimated_cost, 0)
  )
  on conflict (user_id, day) do update set
    requests = public.usage.requests + (case when new.status = 'ok' then 1 else 0 end),
    prompt_tokens = public.usage.prompt_tokens + coalesce(new.prompt_tokens, 0),
    completion_tokens = public.usage.completion_tokens + coalesce(new.completion_tokens, 0),
    estimated_cost = public.usage.estimated_cost + coalesce(new.estimated_cost, 0);
  return new;
end;
$$;
