-- Nexus 101: let the admin portal choose which instructors teach each module.
--
-- Admins can add and remove rows in course_instructors (the link between a
-- module and its instructors). Everyone else stays read-only: with row level
-- security on and no other insert or delete policy, those writes are refused.
--
-- Applied in production on 2026-12-19.

drop policy if exists "admins add course_instructors" on public.course_instructors;
create policy "admins add course_instructors" on public.course_instructors
  for insert with check (is_admin());

drop policy if exists "admins remove course_instructors" on public.course_instructors;
create policy "admins remove course_instructors" on public.course_instructors
  for delete using (is_admin());
