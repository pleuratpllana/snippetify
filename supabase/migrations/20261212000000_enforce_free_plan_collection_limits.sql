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
