-- 0040: Sign-up must use a Gmail address and a correct WhatsApp number.
--
-- The sign-up page checks this too (src/lib/validate.js). These rules make the
-- database refuse a sign-up that skips the page. Existing accounts are not
-- changed or re-checked: the rules run only on new sign-ups and when an email or
-- WhatsApp number is changed.
--
-- Gmail: lower case, ends in @gmail.com, username 6 to 30 letters/numbers
-- (dots allowed, not at the start or end, never two in a row), no "+" part.
-- Phone: Egyptian mobiles (010/011/012/015) are saved as 01XXXXXXXXX however
-- they were typed (+20, 0020, 20, Arabic digits, spaces). Numbers outside Egypt
-- must start with + or 00 and are saved as +<country code and number>.

create or replace function public.nexus_check_gmail(e text)
returns boolean
language sql
immutable
set search_path = ''
as $fn$
  select coalesce(e, '') ~ '^[a-z0-9]([a-z0-9.]*[a-z0-9])?@gmail\.com$'
     and coalesce(e, '') !~ '\.\.'
     and length(replace(split_part(e, '@', 1), '.', '')) between 6 and 30
$fn$;
-- ;;
create or replace function public.nexus_normalise_phone(p text)
returns text
language plpgsql
immutable
set search_path = ''
as $fn$
declare
  t    text;
  d    text;
  intl boolean;
  m    text[];
begin
  t := btrim(translate(coalesce(p, ''), '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789'));
  if t = '' or t !~ '^[-+0-9[:space:]().]+$' then
    return null;
  end if;
  intl := left(t, 1) = '+' or left(t, 2) = '00';
  d := regexp_replace(t, '[^0-9]', '', 'g');
  d := regexp_replace(d, '^00', '');
  m := regexp_match(d, '^(?:20)?0?(1[0125][0-9]{8})$');
  if m is not null and (not intl or left(d, 2) = '20') then
    return '0' || m[1];
  end if;
  if intl and left(d, 2) <> '20' and d ~ '^[1-9][0-9]{7,14}$' and d !~ '^(.)\1+$' then
    return '+' || d;
  end if;
  return null;
end
$fn$;
-- ;;
-- New sign-ups: check the email and the number, and save the number in its
-- clean form, before the account and its profile are created.
create or replace function public.nexus_check_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  phone text;
begin
  if not public.nexus_check_gmail(lower(new.email)) then
    raise exception 'Sign-up refused: email must be a Gmail address'
      using errcode = 'check_violation';
  end if;
  phone := public.nexus_normalise_phone(new.raw_user_meta_data->>'whatsapp_number');
  if phone is null then
    raise exception 'Sign-up refused: WhatsApp number is not valid'
      using errcode = 'check_violation';
  end if;
  new.raw_user_meta_data := jsonb_set(coalesce(new.raw_user_meta_data, '{}'::jsonb), '{whatsapp_number}', to_jsonb(phone));
  return new;
end
$fn$;
-- ;;
drop trigger if exists nexus_check_new_user on auth.users;
-- ;;
create trigger nexus_check_new_user
  before insert on auth.users
  for each row execute function public.nexus_check_new_user();
-- ;;
-- Changing the account email later (through the API) must keep it a Gmail address.
create or replace function public.nexus_check_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $fn$
begin
  if new.email is distinct from old.email and not public.nexus_check_gmail(lower(new.email)) then
    raise exception 'Email must be a Gmail address' using errcode = 'check_violation';
  end if;
  return new;
end
$fn$;
-- ;;
drop trigger if exists nexus_check_email_change on auth.users;
-- ;;
create trigger nexus_check_email_change
  before update of email on auth.users
  for each row execute function public.nexus_check_email_change();
-- ;;
-- Students may edit their own WhatsApp number on their profile; a new number
-- has to be valid and is saved in its clean form. Old numbers stay as they are
-- until someone changes them.
create or replace function public.nexus_check_profile_phone()
returns trigger
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  phone text;
begin
  if new.whatsapp_number is distinct from old.whatsapp_number then
    phone := public.nexus_normalise_phone(new.whatsapp_number);
    if phone is null then
      raise exception 'WhatsApp number is not valid' using errcode = 'check_violation';
    end if;
    new.whatsapp_number := phone;
  end if;
  return new;
end
$fn$;
-- ;;
drop trigger if exists nexus_check_profile_phone on public.profiles;
-- ;;
create trigger nexus_check_profile_phone
  before update of whatsapp_number on public.profiles
  for each row execute function public.nexus_check_profile_phone();
-- ;;
revoke execute on function public.nexus_check_new_user() from public, anon, authenticated;
-- ;;
revoke execute on function public.nexus_check_email_change() from public, anon, authenticated;
-- ;;
revoke execute on function public.nexus_check_profile_phone() from public, anon, authenticated;
