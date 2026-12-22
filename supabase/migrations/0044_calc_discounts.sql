-- 0044: Discount totals per test for Money main Calc (read by calc-discounts).
create or replace function public.code_discount_totals(p_from date)
returns table (module text, item text, egp numeric, bookings bigint)
language sql stable security definer set search_path = ''
as $fn$
  select l -> 'parts' -> 0 ->> 'module', l -> 'parts' -> 0 ->> 'item', sum((l ->> 'extra')::numeric), count(*)
    from public.bookings b, jsonb_array_elements(b.lines) l
   where b.status = 'verified' and (l ->> 'extra')::numeric > 0
     and (b.created_at at time zone 'Africa/Cairo')::date >= p_from
   group by 1, 2 order by 1, 2
$fn$;
revoke execute on function public.code_discount_totals(date) from public, anon, authenticated;
grant execute on function public.code_discount_totals(date) to service_role;
insert into public.server_settings (name, value) values ('calc_key', replace(gen_random_uuid()::text, '-', '')) on conflict do nothing;
