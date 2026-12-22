-- 0043: Promo codes and friend codes.
-- A code gives percent off single modules and tests, never bundles, and never
-- together with another discount on the same item (price.js keeps the biggest).
create table if not exists public.promo_codes (
  code          text primary key check (code ~ '^[A-Z0-9]{4,20}$'),
  kind          text not null default 'promo' check (kind in ('promo', 'referral')),
  owner_user    uuid unique references auth.users(id) on delete cascade,
  owner_key     text,
  percent       numeric check (percent > 0 and percent < 100),   -- referral codes use referral_settings
  module        text,
  max_off       numeric check (max_off > 0),
  first_booking boolean not null default true,
  max_uses      int check (max_uses > 0),
  expires_at    timestamptz,
  active        boolean not null default true,
  note          text,
  created_at    timestamptz not null default now(),
  check ((kind = 'referral' and owner_user is not null and owner_key is not null) or (kind = 'promo' and percent is not null))
);
create index if not exists promo_codes_owner_idx on public.promo_codes (owner_key) where kind = 'referral';

create table if not exists public.referral_settings (
  id             int primary key default 1 check (id = 1),
  enabled        boolean not null default false,
  friend_percent numeric not null default 5  check (friend_percent > 0 and friend_percent < 100),
  step1_friends  int     not null default 3  check (step1_friends > 0),
  step1_percent  numeric not null default 15 check (step1_percent > 0 and step1_percent < 100),
  step2_friends  int     not null default 5,
  step2_percent  numeric not null default 30 check (step2_percent > 0 and step2_percent < 100),
  max_off        numeric not null default 400 check (max_off > 0),
  check (step2_friends > step1_friends)
);
insert into public.referral_settings (id) values (1) on conflict do nothing;

alter table public.promo_codes       enable row level security;
alter table public.referral_settings enable row level security;
revoke all on public.promo_codes, public.referral_settings from anon, authenticated;
grant select, insert, update, delete on public.promo_codes to authenticated;
grant select, update on public.referral_settings to authenticated;
drop policy if exists "admins manage codes" on public.promo_codes;
create policy "admins manage codes" on public.promo_codes for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admins manage referral settings" on public.referral_settings;
create policy "admins manage referral settings" on public.referral_settings for all to authenticated using (public.is_admin()) with check (public.is_admin());

alter table public.bookings add column if not exists code text;
create index if not exists bookings_code_idx on public.bookings (code) where code is not null;
grant select (code) on public.bookings to authenticated;

-- Has this student booked before? Same Gmail, or the same WhatsApp number.
create or replace function public.has_booked_before(p_email text, p_phone text)
returns boolean language sql stable security definer set search_path = ''
as $fn$
  with me as (select public.nexus_email_key(p_email) as k, right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 10) as ph)
  select exists (select 1 from public.past_bookings h, me where h.email_key = me.k)
      or exists (select 1 from public.discount_people d, me where d.kind = 'alumni' and d.email_key = me.k)
      or exists (select 1 from public.bookings b, me where b.status <> 'problem'
                  and (b.email_key = me.k or (length(me.ph) = 10 and right(regexp_replace(b.whatsapp, '\D', '', 'g'), 10) = me.ph)))
$fn$;

-- Can this student use this code now? message is shown to the student.
create or replace function public.check_code(p_email text, p_phone text, p_code text)
returns table (ok boolean, message text, code text, percent numeric, module text, max_off numeric, reason text)
language plpgsql stable security definer set search_path = ''
as $fn$
declare
  c public.promo_codes; s public.referral_settings;
  k text := public.nexus_email_key(p_email);
  no text;
begin
  select * into c from public.promo_codes x where x.code = upper(btrim(p_code));
  select * into s from public.referral_settings where id = 1;
  if c.code is null or not c.active or (c.kind = 'referral' and not s.enabled) then no := 'This code is not correct.';
  elsif c.expires_at < now() then no := 'This code has ended.';
  elsif c.owner_key = k then no := 'This is your own code. Share it with a friend.';
  elsif exists (select 1 from public.bookings b where b.code = c.code and b.email_key = k and b.status <> 'problem') then no := 'You already used this code.';
  elsif c.first_booking and public.has_booked_before(p_email, p_phone) then no := 'This code is only for a first booking.';
  elsif c.max_uses is not null and (select count(*) from public.bookings b where b.code = c.code and b.status <> 'problem') >= c.max_uses then no := 'This code has been used up.';
  end if;
  if no is not null then
    return query select false, no, null::text, null::numeric, null::text, null::numeric, null::text;
  else
    return query select true, null::text, c.code, coalesce(c.percent, s.friend_percent), c.module, c.max_off,
                        case c.kind when 'referral' then 'Friend''s code' else 'Promo code' end;
  end if;
end
$fn$;

-- The student's own friend code and progress. Made the first time it is asked for.
create or replace function public.my_referral()
returns table (code text, friends int, waiting int, friend_percent numeric, step1_friends int, step1_percent numeric, step2_friends int, step2_percent numeric, max_off numeric)
language plpgsql security definer set search_path = ''
as $fn$
declare
  s public.referral_settings; mine text; base text;
  k text := public.nexus_email_key(auth.jwt() ->> 'email');
  abc constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
begin
  select * into s from public.referral_settings where id = 1;
  if auth.uid() is null or k is null or not s.enabled then return; end if;
  select p.code into mine from public.promo_codes p where p.owner_user = auth.uid();
  if mine is null then
    select left(regexp_replace(upper(split_part(btrim(coalesce(p.name, '')), ' ', 1)), '[^A-Z]', '', 'g'), 8) into base from public.profiles p where p.id = auth.uid();
    if coalesce(length(base), 0) < 2 then base := 'NEXUS'; end if;
    for i in 1..8 loop
      mine := base || (select string_agg(substr(abc, 1 + floor(random() * length(abc))::int, 1), '') from generate_series(1, 4));
      insert into public.promo_codes (code, kind, owner_user, owner_key) values (mine, 'referral', auth.uid(), k) on conflict do nothing;
      select p.code into mine from public.promo_codes p where p.owner_user = auth.uid();
      exit when mine is not null;
    end loop;
  end if;
  return query select mine,
    (select count(distinct b.email_key)::int from public.bookings b where b.code = mine and b.status = 'verified'),
    (select count(distinct b.email_key)::int from public.bookings b where b.code = mine and b.status = 'pending'),
    s.friend_percent, s.step1_friends, s.step1_percent, s.step2_friends, s.step2_percent, s.max_off;
end
$fn$;

-- student_discounts gets two more columns: one_line (use it on one module only)
-- and max_off (the most it can take off, in EGP).
drop function if exists public.my_discounts();
drop function if exists public.student_discounts(text);
create function public.student_discounts(p_email text)
returns table (source text, module text, item text, percent numeric, fixed_price numeric, reason text, one_line boolean, max_off numeric)
language sql stable security definer set search_path = ''
as $fn$
  with me as (select public.nexus_email_key(p_email) as k),
  history as (
    select lower(h.module) as module, lower(h.item) as item from public.past_bookings h, me where h.email_key = me.k
    union
    select lower(p ->> 'module'), lower(p ->> 'item')
      from public.bookings b, me, jsonb_array_elements(b.lines) l, jsonb_array_elements(l -> 'parts') p
     where b.email_key = me.k and b.status = 'verified'
  ),
  used as (
    select l ->> 'source' as source from public.bookings b, me, jsonb_array_elements(b.lines) l
     where b.email_key = me.k and b.status <> 'problem' and l ->> 'source' is not null
  ),
  friends as (
    select count(distinct b.email_key)::int as n
      from public.promo_codes c join public.bookings b on b.code = c.code, me
     where c.kind = 'referral' and c.owner_key = me.k and b.status = 'verified' and b.email_key <> me.k
  )
  select 'offer:' || o.id, o.module, o.item, o.percent, o.fixed_price, 'Returning student', false, null::numeric
    from public.offers o
   where o.active and o.prior_item is not null
     and exists (select 1 from history h where h.module = lower(o.module) and h.item = lower(o.prior_item))
  union all
  select 'offer:' || o.id, o.module, o.item, o.percent, o.fixed_price, 'Nexus 101 alumni', false, null
    from public.offers o, me
   where o.active and o.prior_item is null
     and exists (select 1 from public.discount_people d where d.kind = 'alumni' and d.email_key = me.k)
  union all
  select d.kind || ':' || d.id, d.module, null, d.percent, null,
         case d.kind when 'feedback' then 'Thank you for your feedback' else 'Your personal discount' end, false, null
    from public.discount_people d, me
   where d.kind <> 'alumni' and d.email_key = me.k
     and not exists (select 1 from used u where u.source = d.kind || ':' || d.id)
  union all
  -- Friend rewards: at step 1 and step 2 of every round. Earned ones stay even
  -- if friend codes are switched off later.
  select x.source, null, null, x.percent, null, 'Reward for inviting friends', true, x.max_off
    from (select 'referral:' || r || ':' || t.step as source, t.percent, s.max_off
            from public.referral_settings s, friends f, generate_series(0, f.n / s.step2_friends) r,
                 lateral (values (1, s.step1_friends, s.step1_percent), (2, s.step2_friends, s.step2_percent)) t(step, need, percent)
           where r * s.step2_friends + t.need <= f.n) x
   where not exists (select 1 from used u where u.source = x.source)
$fn$;
create function public.my_discounts()
returns table (source text, module text, item text, percent numeric, fixed_price numeric, reason text, one_line boolean, max_off numeric)
language sql stable security definer set search_path = ''
as $fn$ select * from public.student_discounts(auth.jwt() ->> 'email') $fn$;

revoke execute on function public.has_booked_before(text, text), public.check_code(text, text, text), public.student_discounts(text) from public, anon, authenticated;
grant execute on function public.check_code(text, text, text), public.student_discounts(text) to service_role;
revoke execute on function public.my_discounts(), public.my_referral() from public, anon;
grant execute on function public.my_discounts(), public.my_referral() to authenticated;
