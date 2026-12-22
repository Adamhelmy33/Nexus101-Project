-- 0041: Website bookings, "My modules" and returning-student prices.
--
-- Nothing changes for students until a level's booking_on_site switch is turned
-- on in the admin portal (Store levels).
--
-- ── My modules ──────────────────────────────────────────────────────────
--
-- One row per folder a student was given in Google Drive. Make.com adds the row
-- right after it shares the folder of a website booking. Google
-- Drive still decides who can open a folder; a link here opens nothing for an
-- email that was not given access.
--
-- Rows are matched by email, so a student sees their modules as soon as they
-- sign up with the Gmail they booked with, even if they booked before that.

-- Gmail ignores capitals, dots and anything after a "+".
create or replace function public.nexus_email_key(e text)
returns text
language sql
immutable
set search_path = ''
as $fn$
  select case
    when lower(btrim(e)) ~ '@(gmail|googlemail)\.com$'
      then replace(split_part(split_part(lower(btrim(e)), '@', 1), '+', 1), '.', '') || '@gmail.com'
    else lower(btrim(e))
  end
$fn$;

create table if not exists public.student_access (
  id          uuid primary key default gen_random_uuid(),
  email       text not null check (char_length(email) between 3 and 254),
  email_key   text generated always as (public.nexus_email_key(email)) stored,
  module      text not null check (char_length(module) between 1 and 200),
  item        text not null check (char_length(item) between 1 and 100),
  drive_id    text not null check (drive_id ~ '^[A-Za-z0-9_-]{10,100}$'),
  is_file     boolean not null default false,
  granted_at  timestamptz not null default now(),
  active      boolean not null default true,
  unique (email_key, module, item)
);

-- Instructor contact per module, shown only to students who have the module.
-- Filled in from the dashboard: the numbers must not be in this public repo.
create table if not exists public.module_contacts (
  module    text not null,
  name      text not null,
  whatsapp  text not null check (whatsapp ~ '^[0-9]{10,15}$'),
  primary key (module, whatsapp)
);

alter table public.student_access  enable row level security;
alter table public.module_contacts enable row level security;

drop policy if exists "students read own access" on public.student_access;
create policy "students read own access" on public.student_access
  for select to authenticated
  using (active and email_key = public.nexus_email_key(auth.jwt() ->> 'email'));

drop policy if exists "admins manage access" on public.student_access;
create policy "admins manage access" on public.student_access
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "students read contacts of own modules" on public.module_contacts;
create policy "students read contacts of own modules" on public.module_contacts
  for select to authenticated
  using (exists (select 1 from public.student_access a where a.module = module_contacts.module));

drop policy if exists "admins manage contacts" on public.module_contacts;
create policy "admins manage contacts" on public.module_contacts
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

revoke all on public.student_access, public.module_contacts from anon, authenticated;
grant select, insert, update, delete on public.student_access, public.module_contacts to authenticated;

-- ── Bookings ────────────────────────────────────────────────────────────
alter table public.subject_visibility add column if not exists booking_on_site boolean not null default false;

create table if not exists public.bookings (
  id             uuid primary key,
  created_at     timestamptz not null default now(),
  user_id        uuid not null references auth.users(id) on delete cascade,
  student_name   text not null,
  student_email  text not null,
  email_key      text generated always as (public.nexus_email_key(student_email)) stored,
  whatsapp       text not null,
  subject        text not null,
  study_level    text not null,
  lines          jsonb not null,   -- what was bought: price, full price, discount and sheet names
  answers        jsonb not null,   -- the sheet's answer for each module
  bundle_name    text,
  full_egp       numeric not null check (full_egp > 0),
  total_egp      numeric not null check (total_egp > 0 and total_egp <= full_egp),
  payment_method text not null check (payment_method in ('Vodafone Cash', 'InstaPay')),
  transfer_from  text not null check (char_length(transfer_from) between 3 and 100),
  receipt_path   text not null,
  status         text not null default 'pending' check (status in ('pending', 'verified', 'problem')),
  sheet_status   text not null default 'sending' check (sheet_status in ('sending', 'written', 'failed')),
  sheet_error    text,
  -- A one-time code written beside the booking in the sheet (column AD). Make
  -- sends it back when it gives Drive access, which proves the call is real.
  grant_token    uuid not null unique default gen_random_uuid()
);
create index if not exists bookings_created_idx on public.bookings (created_at desc);
create index if not exists bookings_user_idx on public.bookings (user_id, created_at desc);
create index if not exists bookings_email_idx on public.bookings (email_key);
alter table public.bookings enable row level security;

-- Bookings are written only by the submit-booking function (service role).
-- grant_token is left out of the readable columns on purpose.
revoke all on public.bookings from anon, authenticated;
grant select (id, created_at, user_id, student_name, student_email, whatsapp, subject, study_level, lines, bundle_name,
              full_egp, total_egp, payment_method, transfer_from, receipt_path, status, sheet_status, sheet_error)
  on public.bookings to authenticated;
grant update (status) on public.bookings to authenticated;
drop policy if exists "students read own bookings" on public.bookings;
create policy "students read own bookings" on public.bookings
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists "admins update bookings" on public.bookings;
create policy "admins update bookings" on public.bookings
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- Make reports a shared folder to the submit-booking function, which calls this.
-- The code must belong to a booking
-- that has this module, and the test (or the whole module it is part of).
create or replace function public.grant_booking_access(
  p_token uuid, p_module text, p_item text, p_drive_id text, p_is_file boolean default false
)
returns void
language plpgsql
security definer
set search_path = ''
as $fn$
declare b record;
begin
  select id, student_email into b from public.bookings x
   where x.grant_token = p_token
     and exists (select 1 from jsonb_array_elements(x.lines) l, jsonb_array_elements(l -> 'parts') p
                  where lower(p ->> 'module') = lower(btrim(p_module))
                    and lower(p ->> 'item') in (lower(btrim(p_item)), 'whole module'));
  if b.id is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  insert into public.student_access (email, module, item, drive_id, is_file)
  values (b.student_email, btrim(p_module), btrim(p_item), btrim(p_drive_id), coalesce(p_is_file, false))
  on conflict (email_key, module, item) do update
    set drive_id = excluded.drive_id, is_file = excluded.is_file, active = true, granted_at = now();
  update public.bookings set status = 'verified' where id = b.id;
end
$fn$;
revoke execute on function public.grant_booking_access(uuid, text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.grant_booking_access(uuid, text, text, text, boolean) to service_role;

-- Where students send the money. Filled in from the admin portal, so the
-- numbers stay out of this public repo.
create table if not exists public.payment_details (
  method   text primary key check (method in ('Vodafone Cash', 'InstaPay')),
  number   text not null default '',
  shown_as text not null default '',   -- the name the student sees when paying
  link     text check (link is null or link like 'https://%')
);
insert into public.payment_details (method) values ('Vodafone Cash'), ('InstaPay') on conflict do nothing;
alter table public.payment_details enable row level security;
revoke all on public.payment_details from anon, authenticated;
grant select, update on public.payment_details to authenticated;
drop policy if exists "students read payment details" on public.payment_details;
create policy "students read payment details" on public.payment_details for select to authenticated using (true);
drop policy if exists "admins update payment details" on public.payment_details;
create policy "admins update payment details" on public.payment_details
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- Receipts: private. A student can add files to their own folder and nothing else.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "students upload own receipts" on storage.objects;
create policy "students upload own receipts" on storage.objects
  for insert to authenticated with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "admins read receipts" on storage.objects;
create policy "admins read receipts" on storage.objects
  for select to authenticated using (bucket_id = 'receipts' and public.is_admin());

-- Private settings for the server function (the address of the Make scenario).
create table if not exists public.server_settings (name text primary key, value text not null);
alter table public.server_settings enable row level security;
revoke all on public.server_settings from anon, authenticated;

-- ── Returning-student prices ────────────────────────────────────────────
-- Module and test names are the sheet's names, as in "Repeat Offers" in the
-- Money main Calc sheet. prior_item: what the student must have bought before.
-- An offer without prior_item is for emails on the alumni list.
create table if not exists public.offers (
  id          bigint generated always as identity primary key,
  module      text not null,
  prior_item  text,
  item        text not null,
  percent     numeric check (percent > 0 and percent < 100),
  fixed_price numeric check (fixed_price > 0),
  active      boolean not null default true,
  check ((percent is null) <> (fixed_price is null))
);
create unique index if not exists offers_once on public.offers (module, coalesce(prior_item, ''), item);

-- Verified bookings from before website booking (from Season Master).
create table if not exists public.past_bookings (
  email_key text not null,
  module    text not null,
  item      text not null,
  primary key (email_key, module, item)
);

-- alumni: may use the alumni offers. feedback / manual: percent off one booking
-- (module null = any single module or test, never a bundle).
create table if not exists public.discount_people (
  id         bigint generated always as identity primary key,
  kind       text not null check (kind in ('alumni', 'feedback', 'manual')),
  email      text not null check (email like '%@%'),
  email_key  text generated always as (public.nexus_email_key(email)) stored,
  percent    numeric check (percent > 0 and percent < 100),
  module     text,
  note       text,
  created_at timestamptz not null default now(),
  check (kind = 'alumni' or percent is not null)
);
create unique index if not exists discount_people_list on public.discount_people (kind, email_key) where kind <> 'manual';

alter table public.offers          enable row level security;
alter table public.past_bookings   enable row level security;
alter table public.discount_people enable row level security;
revoke all on public.offers, public.past_bookings, public.discount_people from anon, authenticated;
grant select, update on public.offers to authenticated;
grant select, insert, delete on public.discount_people to authenticated;
drop policy if exists "admins manage offers" on public.offers;
create policy "admins manage offers" on public.offers for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admins manage discount people" on public.discount_people;
create policy "admins manage discount people" on public.discount_people for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Every discount an email can use now. One line is discounted by the best single
-- offer; offers never add up (the function that prices the booking does that).
create or replace function public.student_discounts(p_email text)
returns table (source text, module text, item text, percent numeric, fixed_price numeric, reason text)
language sql
stable
security definer
set search_path = ''
as $fn$
  with me as (select public.nexus_email_key(p_email) as k),
  history as (
    select lower(h.module) as module, lower(h.item) as item from public.past_bookings h, me where h.email_key = me.k
    union
    select lower(p ->> 'module'), lower(p ->> 'item')
      from public.bookings b, me, jsonb_array_elements(b.lines) l, jsonb_array_elements(l -> 'parts') p
     where b.email_key = me.k and b.status = 'verified'
  )
  select 'offer:' || o.id, o.module, o.item, o.percent, o.fixed_price, 'Returning student'
    from public.offers o
   where o.active and o.prior_item is not null
     and exists (select 1 from history h where h.module = lower(o.module) and h.item = lower(o.prior_item))
  union all
  select 'offer:' || o.id, o.module, o.item, o.percent, o.fixed_price, 'Nexus 101 alumni'
    from public.offers o, me
   where o.active and o.prior_item is null
     and exists (select 1 from public.discount_people d where d.kind = 'alumni' and d.email_key = me.k)
  union all
  select d.kind || ':' || d.id, d.module, null, d.percent, null,
         case d.kind when 'feedback' then 'Thank you for your feedback' else 'Your personal discount' end
    from public.discount_people d, me
   where d.kind <> 'alumni' and d.email_key = me.k
     -- used once: gone as soon as a booking has it, back if that booking is a problem
     and not exists (select 1 from public.bookings b, jsonb_array_elements(b.lines) l
                      where b.email_key = me.k and b.status <> 'problem' and l ->> 'source' = d.kind || ':' || d.id)
$fn$;
revoke execute on function public.student_discounts(text) from public, anon, authenticated;
grant execute on function public.student_discounts(text) to service_role;

create or replace function public.my_discounts()
returns table (source text, module text, item text, percent numeric, fixed_price numeric, reason text)
language sql
stable
security definer
set search_path = ''
as $fn$ select * from public.student_discounts(auth.jwt() ->> 'email') $fn$;
revoke execute on function public.my_discounts() from public, anon;
grant execute on function public.my_discounts() to authenticated;

insert into public.offers (module, prior_item, item, percent, fixed_price) values
  ('Engineering Mathematics 1', 'Test 1', 'Test 2', 10, null),
  ('Engineering Science 1', 'Test 1', 'Test 2', 10, null),
  ('Applied Engineering Sciences (CS)', 'Test 1', 'Test 2', 10, null),
  ('Engineering Mathematics 2', 'Test 1', 'Test 2', 10, null),
  ('Engineering Mathematics 2', 'Test 2', 'Final', 10, null),
  ('Engineering Science 2', 'Test 1', 'Test 2', 10, null),
  ('Engineering Science 2', 'Test 2', 'Final', 10, null),
  ('Chemistry 1', 'Exam 1', 'Exam 2', 10, null),
  ('Biology 1', 'Exam 1', 'Exam 2', 10, null),
  ('Advanced Chemistry', 'Exam 1', 'Exam 2', 10, null),
  ('Biology 2', 'Exam 1', 'Exam 2', 10, null),
  ('Biochemistry', 'In class test 1', 'In class test 2', null, 750),
  ('Mechanical Science', 'Phase Test', 'Final', 10, null),
  ('Engineering Mathematics', 'In-Class Test (MEM)', 'Final Exam', null, 1100),
  ('Engineering Mathematics', 'In-Class Test', 'Final Exam', null, 1100),
  ('Introduction to Manufacturing Technology', 'In-Class Test', 'Final', 10, null),
  ('Introduction to Electronic systems', 'In-Class Test 1', 'In-Class Test 2', 10, null),
  ('Digital Electronics', null, 'Final', 10, null),
  ('Engineering Mathematics', null, 'In-Class Test (MEM)', 10, null),
  ('Introduction to Design (Catia)', null, 'Full Course', 10, null),
  ('Circuit Theory and Analysis', null, 'In-Class Test 1', 10, null),
  ('Introduction to Electronic systems', null, 'In-Class Test 1', 10, null)
on conflict do nothing;
