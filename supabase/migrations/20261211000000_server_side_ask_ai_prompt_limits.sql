create table if not exists public.ask_ai_prompt_limits (
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_started_at timestamptz not null default now(),
  prompt_count integer not null default 0 check (prompt_count >= 0)
);

alter table public.ask_ai_prompt_limits enable row level security;
alter table public.ask_ai_prompt_limits force row level security;
revoke all on public.ask_ai_prompt_limits from public, anon, authenticated;

create or replace function public.consume_ask_ai_prompt(
  p_user_id uuid,
  p_limit integer default 5,
  p_window_seconds integer default 43200
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  current_count integer;
begin
  insert into public.ask_ai_prompt_limits (user_id, window_started_at, prompt_count)
  values (p_user_id, clock_timestamp(), 1)
  on conflict (user_id) do update
    set window_started_at = case
          when public.ask_ai_prompt_limits.window_started_at
               + make_interval(secs => p_window_seconds) <= clock_timestamp()
            then clock_timestamp()
          else public.ask_ai_prompt_limits.window_started_at
        end,
        prompt_count = case
          when public.ask_ai_prompt_limits.window_started_at
               + make_interval(secs => p_window_seconds) <= clock_timestamp()
            then 1
          else least(public.ask_ai_prompt_limits.prompt_count + 1, p_limit + 1)
        end
  returning prompt_count into current_count;

  return current_count <= p_limit;
end;
$$;

revoke all on function public.consume_ask_ai_prompt(uuid, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_ask_ai_prompt(uuid, integer, integer) to service_role;
