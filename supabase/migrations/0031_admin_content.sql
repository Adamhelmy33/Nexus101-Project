-- Admin portal: let admins change store and team content from the website
-- instead of the source code. Applied in production on 2026-12-18.
-- Admins are profiles with role = 'admin' (is_admin(), locked down in 0027).

-- 1. Free revision cards shown on a store level (was LEVEL_EXTRAS in code).
create table if not exists public.level_free_revisions (
  id          uuid primary key default gen_random_uuid(),
  subject     text not null check (subject in ('engineering', 'physiotherapy', 'pharmacy')),
  study_level text not null check (study_level in ('ifp', 'level-4', 'level-5')),
  title       text not null check (char_length(title) between 1 and 200),
  subtitle    text check (subtitle is null or char_length(subtitle) <= 200),
  href        text not null check (char_length(href) <= 500 and href ~ '^https://[^[:space:]]+$'),
  position    integer not null default 0,
  published   boolean not null default true,
  created_at  timestamptz not null default now()
);
alter table public.level_free_revisions enable row level security;

drop policy if exists "anyone reads published free revisions" on public.level_free_revisions;
drop policy if exists "admins add free revisions"    on public.level_free_revisions;
drop policy if exists "admins edit free revisions"   on public.level_free_revisions;
drop policy if exists "admins delete free revisions" on public.level_free_revisions;
create policy "anyone reads published free revisions" on public.level_free_revisions
  for select using (published or is_admin());
create policy "admins add free revisions" on public.level_free_revisions
  for insert with check (is_admin());
create policy "admins edit free revisions" on public.level_free_revisions
  for update using (is_admin()) with check (is_admin());
create policy "admins delete free revisions" on public.level_free_revisions
  for delete using (is_admin());
grant select on public.level_free_revisions to anon, authenticated;
grant insert, update, delete on public.level_free_revisions to authenticated;

insert into public.level_free_revisions (subject, study_level, title, subtitle, href, position)
select 'physiotherapy', 'level-5',
       'Parkinson''s Disease Revision | Neurosciences 2 Physiotherapy OSCE (3 Stations) | Nexus 101',
       'Free OSCE revision on our YouTube channel',
       'https://youtu.be/f_XctoHPlWg', 1
where not exists (
  select 1 from public.level_free_revisions where href = 'https://youtu.be/f_XctoHPlWg'
);

-- 2. Physiotherapy Level 5 gets its own row so its WhatsApp link can be set later.
insert into public.subject_visibility (subject, study_level, visible, whatsapp_group_url)
values ('physiotherapy', 'level-5', true, null)
on conflict (subject, study_level) do nothing;

-- 3. Instructors: show/hide on the Team page, and an order.
alter table public.instructors add column if not exists visible  boolean not null default true;
alter table public.instructors add column if not exists position integer;

-- 4. Admin write access (everyone else stays read-only).
drop policy if exists "admins edit courses" on public.courses;
create policy "admins edit courses" on public.courses
  for update using (is_admin()) with check (is_admin());

drop policy if exists "anyone reads course_items" on public.course_items;
drop policy if exists "anyone reads published course_items" on public.course_items;
create policy "anyone reads published course_items" on public.course_items
  for select using (published = true or is_admin());
drop policy if exists "admins edit course_items" on public.course_items;
create policy "admins edit course_items" on public.course_items
  for update using (is_admin()) with check (is_admin());

drop policy if exists "admins edit bundles" on public.bundles;
create policy "admins edit bundles" on public.bundles
  for update using (is_admin()) with check (is_admin());

drop policy if exists "admins add store levels"  on public.subject_visibility;
drop policy if exists "admins edit store levels" on public.subject_visibility;
create policy "admins add store levels" on public.subject_visibility
  for insert with check (is_admin());
create policy "admins edit store levels" on public.subject_visibility
  for update using (is_admin()) with check (is_admin());

drop policy if exists "admins add instructors"    on public.instructors;
drop policy if exists "admins edit instructors"   on public.instructors;
drop policy if exists "admins delete instructors" on public.instructors;
create policy "admins add instructors" on public.instructors
  for insert with check (is_admin());
create policy "admins edit instructors" on public.instructors
  for update using (is_admin()) with check (is_admin());
create policy "admins delete instructors" on public.instructors
  for delete using (is_admin());
