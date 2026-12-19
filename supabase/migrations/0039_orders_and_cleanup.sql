-- 0039: Orders tab + clean-up.
--
-- 1. handle_new_user() only runs as the sign-up trigger. Nobody needs to call it
--    through the API, so take that right away (Security Advisor warning).
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- 2. cart_orders: one row each time a student presses Checkout, so the owner sees
--    every checkout in the admin portal, even when the Google form is never sent.
--    Students can add their own rows only; the name, email and WhatsApp number are
--    copied from their profile by the database, never taken from the browser.
create table if not exists public.cart_orders (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  student_name  text,
  student_email text,
  whatsapp      text,
  subject     text not null check (char_length(subject) <= 40),
  study_level text not null check (char_length(study_level) <= 40),
  items       jsonb not null check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 40
                                    and pg_column_size(items) < 20000),
  total_egp   numeric not null default 0 check (total_egp >= 0 and total_egp <= 1000000),
  paid        boolean not null default false
);
create index if not exists cart_orders_created_at_idx on public.cart_orders (created_at desc);
create index if not exists cart_orders_user_idx on public.cart_orders (user_id, created_at desc);

create or replace function public.cart_orders_fill()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare p record;
begin
  if auth.uid() is null then
    raise exception 'sign in first';
  end if;
  new.user_id := auth.uid();
  new.created_at := now();
  new.paid := false;
  -- A gentle limit against someone filling the table: 30 checkouts an hour each.
  if (select count(*) from public.cart_orders
       where user_id = new.user_id and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'too many checkouts, try again later';
  end if;
  select name, email, whatsapp_number into p from public.profiles where id = new.user_id;
  new.student_name := p.name;
  new.student_email := p.email;
  new.whatsapp := p.whatsapp_number;
  return new;
end $$;
revoke execute on function public.cart_orders_fill() from public, anon, authenticated;

drop trigger if exists cart_orders_fill on public.cart_orders;
create trigger cart_orders_fill before insert on public.cart_orders
  for each row execute function public.cart_orders_fill();

alter table public.cart_orders enable row level security;

drop policy if exists "students add own checkouts" on public.cart_orders;
create policy "students add own checkouts" on public.cart_orders
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "admins read checkouts" on public.cart_orders;
create policy "admins read checkouts" on public.cart_orders
  for select using (is_admin());

drop policy if exists "admins mark checkouts" on public.cart_orders;
create policy "admins mark checkouts" on public.cart_orders
  for update using (is_admin()) with check (is_admin());

drop policy if exists "admins delete checkouts" on public.cart_orders;
create policy "admins delete checkouts" on public.cart_orders
  for delete using (is_admin());

revoke all on public.cart_orders from anon;
grant select, insert, update, delete on public.cart_orders to authenticated;
