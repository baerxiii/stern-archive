-- Apply in the Supabase SQL editor to enable private cross-device history.
begin;

create table if not exists public.listening_history (
  user_id uuid not null references auth.users(id) on delete cascade,
  item_id text not null,
  entry jsonb not null,
  updated_at_ms bigint not null,
  primary key (user_id, item_id)
);

alter table public.listening_history enable row level security;
revoke all on public.listening_history from anon, authenticated;
grant select, insert, update on public.listening_history to authenticated;

drop policy if exists "Users read their own listening history" on public.listening_history;
drop policy if exists "Users insert their own listening history" on public.listening_history;
drop policy if exists "Users update their own listening history" on public.listening_history;
create policy "Users read their own listening history" on public.listening_history
  for select to authenticated using (user_id = auth.uid());
create policy "Users insert their own listening history" on public.listening_history
  for insert to authenticated with check (user_id = auth.uid());
create policy "Users update their own listening history" on public.listening_history
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create or replace function public.sync_listening_history(entries jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  item jsonb;
  result jsonb;
begin
  if auth.uid() is null then
    raise exception 'Sign in to sync listening history';
  end if;
  if jsonb_typeof(entries) is distinct from 'array' then
    raise exception 'Listening history must be an array';
  end if;

  for item in select value from jsonb_array_elements(entries) order by value ->> 'id' loop
    if jsonb_typeof(item -> 'id') is distinct from 'string'
      or jsonb_typeof(item -> 'updatedAt') is distinct from 'number' then
      raise exception 'Invalid listening history entry';
    end if;
    insert into public.listening_history (user_id, item_id, entry, updated_at_ms)
    values (auth.uid(), item ->> 'id', item, (item ->> 'updatedAt')::bigint)
    on conflict (user_id, item_id) do update
      set entry = excluded.entry, updated_at_ms = excluded.updated_at_ms
      where excluded.updated_at_ms > listening_history.updated_at_ms;
  end loop;

  select coalesce(jsonb_agg(entry), '[]'::jsonb) into result
    from public.listening_history where user_id = auth.uid();
  return result;
end;
$$;

revoke all on function public.sync_listening_history(jsonb) from public, anon;
grant execute on function public.sync_listening_history(jsonb) to authenticated;
commit;
