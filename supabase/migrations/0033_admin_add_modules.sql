-- Nexus 101: let the admin portal add new modules and new parts (tests and finals).
--
-- 1. Modules can now sit on Level 5 too (Physiotherapy Level 5), like sign-ups
--    and store levels already can since 0026.
-- 2. Admins can insert rows into courses and course_items. Nobody else can:
--    with row level security on and no other insert policy, every other insert
--    is refused. Reading stays as before (published rows, or everything for admins).
--
-- Applied in production on 2026-12-18.

alter table public.courses drop constraint if exists courses_study_level_check;
alter table public.courses
  add constraint courses_study_level_check
  check (study_level in ('ifp', 'level-4', 'level-5'));

drop policy if exists "admins add courses" on public.courses;
create policy "admins add courses" on public.courses
  for insert with check (is_admin());

drop policy if exists "admins add course_items" on public.course_items;
create policy "admins add course_items" on public.course_items
  for insert with check (is_admin());
