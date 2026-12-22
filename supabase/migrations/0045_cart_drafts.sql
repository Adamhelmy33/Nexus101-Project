-- 0045: Unfinished bookings, and what a student already has.
-- cart_drafts: one row per student and level while something is in the cart.
-- The site saves it through save_my_cart(); emptying the cart or booking
-- removes it. Only admins can read it.
create table if not exists public.cart_drafts (
  user_id      uuid not null references auth.users(id) on delete cascade,
  subject      text not null check (char_length(subject) <= 40),
  study_level  text not null check (char_length(study_level) <= 40),
  items        jsonb not null check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 20 and pg_column_size(items) < 10000),
  total_egp    numeric not null default 0 check (total_egp between 0 and 1000000),
  opened_form  boolean not null default false,   -- reached the booking page
  updated_at   timestamptz not null default now(),
  contacted_at timestamptz,
  primary key (user_id, subject, study_level)
);
alter table public.cart_drafts enable row level security;
revoke all on public.cart_drafts from anon, authenticated;

create or replace function public.save_my_cart(p_subject text, p_level text, p_items jsonb, p_total numeric, p_opened boolean default false)
returns void language plpgsql security definer set search_path = ''
as $fn$
begin
  if auth.uid() is null or public.is_admin() then return; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    delete from public.cart_drafts where user_id = auth.uid() and subject = p_subject and study_level = p_level;
    return;
  end if;
  if not exists (select 1 from public.subject_visibility v where v.subject = p_subject and v.study_level = p_level) then return; end if;
  insert into public.cart_drafts as d (user_id, subject, study_level, items, total_egp, opened_form)
  values (auth.uid(), p_subject, p_level, p_items, coalesce(p_total, 0), coalesce(p_opened, false))
  on conflict (user_id, subject, study_level) do update
     set updated_at  = case when d.items is distinct from excluded.items or (excluded.opened_form and not d.opened_form) then now() else d.updated_at end,
         opened_form = d.opened_form or excluded.opened_form,
         items = excluded.items, total_egp = excluded.total_egp;
end
$fn$;

-- For the admin portal: carts left for an hour or more, with no booking sent
-- for that level since. Older than 60 days are left out.
create or replace function public.unfinished_carts()
returns table (user_id uuid, subject text, study_level text, items jsonb, total_egp numeric, opened_form boolean, updated_at timestamptz, contacted_at timestamptz,
               student_name text, student_email text, whatsapp text)
language sql stable security definer set search_path = ''
as $fn$
  select d.user_id, d.subject, d.study_level, d.items, d.total_egp, d.opened_form, d.updated_at, d.contacted_at, p.name, p.email, p.whatsapp_number
    from public.cart_drafts d join public.profiles p on p.id = d.user_id
   where public.is_admin()
     and d.updated_at between now() - interval '60 days' and now() - interval '1 hour'
     and not exists (select 1 from public.bookings b where b.user_id = d.user_id and b.subject = d.subject and b.study_level = d.study_level
                      and b.status <> 'problem' and b.created_at >= d.updated_at)
   order by d.updated_at desc
$fn$;

create or replace function public.mark_cart(p_user uuid, p_subject text, p_level text, p_remove boolean default false)
returns void language plpgsql security definer set search_path = ''
as $fn$
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  if p_remove then delete from public.cart_drafts where user_id = p_user and subject = p_subject and study_level = p_level;
  else update public.cart_drafts set contacted_at = now() where user_id = p_user and subject = p_subject and study_level = p_level;
  end if;
end
$fn$;

-- The signed-in student's own past picks, so the cart never suggests them again.
create or replace function public.my_items()
returns table (module text, item text) language sql stable security definer set search_path = ''
as $fn$
  with me as (select public.nexus_email_key(auth.jwt() ->> 'email') as k)
  select h.module, h.item from public.past_bookings h, me where h.email_key = me.k
  union
  select p ->> 'module', p ->> 'item' from public.bookings b, me, jsonb_array_elements(b.lines) l, jsonb_array_elements(l -> 'parts') p
   where b.email_key = me.k and b.status <> 'problem'
$fn$;

revoke execute on function public.save_my_cart(text, text, jsonb, numeric, boolean), public.unfinished_carts(), public.mark_cart(uuid, text, text, boolean), public.my_items() from public, anon;
grant execute on function public.save_my_cart(text, text, jsonb, numeric, boolean), public.unfinished_carts(), public.mark_cart(uuid, text, text, boolean), public.my_items() to authenticated;
