create extension if not exists pgcrypto;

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

create or replace function public.is_email_confirmed()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, auth
as $$
  select exists (
    select 1
    from auth.users
    where id = auth.uid()
      and email_confirmed_at is not null
  );
$$;

revoke all on function public.is_email_confirmed() from public;
grant execute on function public.is_email_confirmed() to authenticated;

create table if not exists public.snippets (
  user_id uuid not null references auth.users(id) on delete cascade,
  id bigint not null,
  title text not null,
  subtitle text,
  code_content text not null default '',
  language text not null default 'plaintext',
  tags text[] not null default array['No tags']::text[],
  is_starred boolean not null default false,
  usage_count integer not null default 0,
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.folders (
  user_id uuid not null references auth.users(id) on delete cascade,
  id bigint not null,
  title text not null,
  description text,
  color text,
  snippet_ids bigint[] not null default '{}',
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.ask_ai_chat_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'New chat',
  is_pinned boolean not null default false,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.ask_ai_chat_sessions
  add column if not exists is_pinned boolean not null default false;

create table if not exists public.ask_ai_chat_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.ask_ai_chat_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  prompt text not null,
  result text not null default '',
  position integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists ask_ai_chat_sessions_user_updated_idx
on public.ask_ai_chat_sessions (user_id, is_pinned desc, is_archived, updated_at desc);

create index if not exists ask_ai_chat_messages_session_position_idx
on public.ask_ai_chat_messages (session_id, position, created_at);

create unique index if not exists ask_ai_chat_messages_session_position_unique_idx
on public.ask_ai_chat_messages (session_id, position);

alter table public.snippets enable row level security;
alter table public.folders enable row level security;
alter table public.ask_ai_chat_sessions enable row level security;
alter table public.ask_ai_chat_messages enable row level security;
alter table public.snippets force row level security;
alter table public.folders force row level security;
alter table public.ask_ai_chat_sessions force row level security;
alter table public.ask_ai_chat_messages force row level security;

revoke all on public.snippets from public, anon;
revoke all on public.folders from public, anon;
revoke all on public.ask_ai_chat_sessions from public, anon;
revoke all on public.ask_ai_chat_messages from public, anon;
grant select, insert, update, delete on public.snippets to authenticated;
grant select, insert, update, delete on public.folders to authenticated;
grant select, insert, update, delete on public.ask_ai_chat_sessions to authenticated;
grant select, insert, update, delete on public.ask_ai_chat_messages to authenticated;

drop policy if exists "Users can read own confirmed snippets" on public.snippets;
drop policy if exists "Users can insert own confirmed snippets" on public.snippets;
drop policy if exists "Users can update own confirmed snippets" on public.snippets;
drop policy if exists "Users can delete own confirmed snippets" on public.snippets;

create policy "Users can read own confirmed snippets"
on public.snippets
for select
to authenticated
using (auth.uid() = user_id and public.is_email_confirmed());

create policy "Users can insert own confirmed snippets"
on public.snippets
for insert
to authenticated
with check (auth.uid() = user_id and public.is_email_confirmed());

create policy "Users can update own confirmed snippets"
on public.snippets
for update
to authenticated
using (auth.uid() = user_id and public.is_email_confirmed())
with check (auth.uid() = user_id and public.is_email_confirmed());

create policy "Users can delete own confirmed snippets"
on public.snippets
for delete
to authenticated
using (auth.uid() = user_id and public.is_email_confirmed());

drop policy if exists "Users can read own confirmed folders" on public.folders;
drop policy if exists "Users can insert own confirmed folders" on public.folders;
drop policy if exists "Users can update own confirmed folders" on public.folders;
drop policy if exists "Users can delete own confirmed folders" on public.folders;

create policy "Users can read own confirmed folders"
on public.folders
for select
to authenticated
using (auth.uid() = user_id and public.is_email_confirmed());

create policy "Users can insert own confirmed folders"
on public.folders
for insert
to authenticated
with check (auth.uid() = user_id and public.is_email_confirmed());

create policy "Users can update own confirmed folders"
on public.folders
for update
to authenticated
using (auth.uid() = user_id and public.is_email_confirmed())
with check (auth.uid() = user_id and public.is_email_confirmed());

create policy "Users can delete own confirmed folders"
on public.folders
for delete
to authenticated
using (auth.uid() = user_id and public.is_email_confirmed());

drop policy if exists "Users can read own confirmed ask ai chat sessions" on public.ask_ai_chat_sessions;
drop policy if exists "Users can insert own confirmed ask ai chat sessions" on public.ask_ai_chat_sessions;
drop policy if exists "Users can update own confirmed ask ai chat sessions" on public.ask_ai_chat_sessions;
drop policy if exists "Users can delete own confirmed ask ai chat sessions" on public.ask_ai_chat_sessions;

create policy "Users can read own confirmed ask ai chat sessions"
on public.ask_ai_chat_sessions
for select
to authenticated
using (auth.uid() = user_id and public.is_email_confirmed());

create policy "Users can insert own confirmed ask ai chat sessions"
on public.ask_ai_chat_sessions
for insert
to authenticated
with check (auth.uid() = user_id and public.is_email_confirmed());

create policy "Users can update own confirmed ask ai chat sessions"
on public.ask_ai_chat_sessions
for update
to authenticated
using (auth.uid() = user_id and public.is_email_confirmed())
with check (auth.uid() = user_id and public.is_email_confirmed());

create policy "Users can delete own confirmed ask ai chat sessions"
on public.ask_ai_chat_sessions
for delete
to authenticated
using (auth.uid() = user_id and public.is_email_confirmed());

drop policy if exists "Users can read own confirmed ask ai chat messages" on public.ask_ai_chat_messages;
drop policy if exists "Users can insert own confirmed ask ai chat messages" on public.ask_ai_chat_messages;
drop policy if exists "Users can update own confirmed ask ai chat messages" on public.ask_ai_chat_messages;
drop policy if exists "Users can delete own confirmed ask ai chat messages" on public.ask_ai_chat_messages;

create policy "Users can read own confirmed ask ai chat messages"
on public.ask_ai_chat_messages
for select
to authenticated
using (
  auth.uid() = user_id
  and public.is_email_confirmed()
  and exists (
    select 1
    from public.ask_ai_chat_sessions sessions
    where sessions.id = ask_ai_chat_messages.session_id
      and sessions.user_id = auth.uid()
  )
);

create policy "Users can insert own confirmed ask ai chat messages"
on public.ask_ai_chat_messages
for insert
to authenticated
with check (
  auth.uid() = user_id
  and public.is_email_confirmed()
  and exists (
    select 1
    from public.ask_ai_chat_sessions sessions
    where sessions.id = ask_ai_chat_messages.session_id
      and sessions.user_id = auth.uid()
  )
);

create policy "Users can update own confirmed ask ai chat messages"
on public.ask_ai_chat_messages
for update
to authenticated
using (
  auth.uid() = user_id
  and public.is_email_confirmed()
  and exists (
    select 1
    from public.ask_ai_chat_sessions sessions
    where sessions.id = ask_ai_chat_messages.session_id
      and sessions.user_id = auth.uid()
  )
)
with check (
  auth.uid() = user_id
  and public.is_email_confirmed()
  and exists (
    select 1
    from public.ask_ai_chat_sessions sessions
    where sessions.id = ask_ai_chat_messages.session_id
      and sessions.user_id = auth.uid()
  )
);

create policy "Users can delete own confirmed ask ai chat messages"
on public.ask_ai_chat_messages
for delete
to authenticated
using (
  auth.uid() = user_id
  and public.is_email_confirmed()
  and exists (
    select 1
    from public.ask_ai_chat_sessions sessions
    where sessions.id = ask_ai_chat_messages.session_id
      and sessions.user_id = auth.uid()
  )
);

-- Restrictive guards keep any pre-existing permissive policies from widening access.
drop policy if exists "Enforce owner scope on snippets" on public.snippets;
create policy "Enforce owner scope on snippets"
on public.snippets as restrictive for all to authenticated
using (auth.uid() = user_id and public.is_email_confirmed())
with check (auth.uid() = user_id and public.is_email_confirmed());

drop policy if exists "Enforce owner scope on folders" on public.folders;
create policy "Enforce owner scope on folders"
on public.folders as restrictive for all to authenticated
using (auth.uid() = user_id and public.is_email_confirmed())
with check (auth.uid() = user_id and public.is_email_confirmed());

drop policy if exists "Enforce owner scope on ask ai chat sessions" on public.ask_ai_chat_sessions;
create policy "Enforce owner scope on ask ai chat sessions"
on public.ask_ai_chat_sessions as restrictive for all to authenticated
using (auth.uid() = user_id and public.is_email_confirmed())
with check (auth.uid() = user_id and public.is_email_confirmed());

drop policy if exists "Enforce owner scope on ask ai chat messages" on public.ask_ai_chat_messages;
create policy "Enforce owner scope on ask ai chat messages"
on public.ask_ai_chat_messages as restrictive for all to authenticated
using (
  auth.uid() = user_id
  and public.is_email_confirmed()
  and exists (
    select 1
    from public.ask_ai_chat_sessions sessions
    where sessions.id = ask_ai_chat_messages.session_id
      and sessions.user_id = auth.uid()
  )
)
with check (
  auth.uid() = user_id
  and public.is_email_confirmed()
  and exists (
    select 1
    from public.ask_ai_chat_sessions sessions
    where sessions.id = ask_ai_chat_messages.session_id
      and sessions.user_id = auth.uid()
  )
);

create or replace function public.enforce_free_collection_limit()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
declare
  item_count bigint;
begin
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));

  if tg_table_name = 'snippets' then
    if exists (select 1 from public.snippets where user_id = new.user_id and id = new.id) then
      return new;
    end if;
    select count(*) into item_count from public.snippets where user_id = new.user_id;
    if item_count >= 50 then
      raise exception 'Free plan limit reached: a maximum of 50 snippets is allowed.' using errcode = '23514';
    end if;
  elsif tg_table_name = 'folders' then
    if exists (select 1 from public.folders where user_id = new.user_id and id = new.id) then
      return new;
    end if;
    select count(*) into item_count from public.folders where user_id = new.user_id;
    if item_count >= 5 then
      raise exception 'Free plan limit reached: a maximum of 5 folders is allowed.' using errcode = '23514';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists enforce_free_snippet_limit on public.snippets;
create trigger enforce_free_snippet_limit before insert on public.snippets
for each row execute function public.enforce_free_collection_limit();

drop trigger if exists enforce_free_folder_limit on public.folders;
create trigger enforce_free_folder_limit before insert on public.folders
for each row execute function public.enforce_free_collection_limit();

revoke all on function public.enforce_free_collection_limit() from public, anon;
grant execute on function public.enforce_free_collection_limit() to authenticated, service_role;
