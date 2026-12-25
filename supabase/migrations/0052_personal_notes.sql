-- 0052: A short note on the home page for one account. Only that account can
-- read its own note; rows are written in the Supabase dashboard.
create table if not exists public.personal_notes (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 120),
  created_at timestamptz not null default now()
);
alter table public.personal_notes enable row level security;
revoke all on public.personal_notes from anon, authenticated;
grant select on public.personal_notes to authenticated;
drop policy if exists "own note only" on public.personal_notes;
create policy "own note only" on public.personal_notes for select to authenticated using (user_id = (select auth.uid()));
