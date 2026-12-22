-- 0042: One booking is written to the sheet at a time. Make finds the next free
-- row by reading the tab, so two bookings in the same second could pick the same
-- row. The submit-booking function holds this lock while Make writes.
create table if not exists public.sheet_lock (id int primary key check (id = 1), holder uuid, until timestamptz not null);
insert into public.sheet_lock values (1, null, now()) on conflict do nothing;
alter table public.sheet_lock enable row level security;
revoke all on public.sheet_lock from anon, authenticated;

create or replace function public.take_sheet_lock(p_holder uuid) returns boolean
language sql volatile set search_path = ''
as $fn$
  with t as (update public.sheet_lock set holder = p_holder, until = now() + interval '45 seconds'
             where id = 1 and (until < now() or holder is null) returning 1)
  select exists (select 1 from t)
$fn$;
revoke execute on function public.take_sheet_lock(uuid) from public, anon, authenticated;
grant execute on function public.take_sheet_lock(uuid) to service_role;
