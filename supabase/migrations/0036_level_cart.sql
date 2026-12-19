-- Nexus 101: a store cart for each level.
--
-- Each level (subject + study level) can turn the cart on and has its own
-- Google form that cart orders go to. The cart starts switched off everywhere.
-- Admins already edit these rows (0031); everyone can read them (0015).
--
-- Applied in production on 2026-12-19.

alter table public.subject_visibility add column if not exists cart_enabled boolean not null default false;
alter table public.subject_visibility add column if not exists cart_form_url text;
