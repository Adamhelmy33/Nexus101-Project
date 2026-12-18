-- Nexus 101: let the admin portal add new bundles.
--
-- 1. Bundles can sit on Level 5 too, like modules since 0033.
-- 2. Admins can insert bundles and the modules or tests inside them
--    (bundle_components). With row level security on and no other insert
--    policy, every other insert is refused. Reading stays as before.
--
-- Applied in production on 2026-12-18.

alter table public.bundles drop constraint if exists bundles_study_level_check;
alter table public.bundles
  add constraint bundles_study_level_check
  check (study_level in ('ifp', 'level-4', 'level-5'));

drop policy if exists "admins add bundles" on public.bundles;
create policy "admins add bundles" on public.bundles
  for insert with check (is_admin());

drop policy if exists "admins add bundle_components" on public.bundle_components;
create policy "admins add bundle_components" on public.bundle_components
  for insert with check (is_admin());
