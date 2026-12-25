-- 0048: A student joins the list only once their email is confirmed.
-- Before: the profile was made with the account. Now it waits for the code sent
-- by email, so an address nobody can open never reaches the students list.
-- With "Confirm email" off in Supabase, accounts are confirmed as they are made
-- and nothing changes. The Gmail and phone rules still run first (0040).
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path to 'public'
as $function$
begin
  if new.email_confirmed_at is null then return new; end if;
  insert into public.profiles (
    id, email, name, role, whatsapp_number, is_returning_student, referral_source,
    high_school_system, major_subject, major_study_level, programme, programme_level
  ) values (
    new.id, new.email, coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)), 'student',
    new.raw_user_meta_data->>'whatsapp_number', (new.raw_user_meta_data->>'is_returning_student')::boolean,
    new.raw_user_meta_data->>'referral_source', new.raw_user_meta_data->>'high_school_system',
    nullif(new.raw_user_meta_data->>'major_subject', ''), nullif(new.raw_user_meta_data->>'major_study_level', ''),
    nullif(new.raw_user_meta_data->>'programme', ''), nullif(new.raw_user_meta_data->>'programme_level', '')
  ) on conflict (id) do nothing;
  return new;
end;
$function$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_confirmed on auth.users;
create trigger on_auth_user_confirmed
  after update of email_confirmed_at on auth.users
  for each row when (old.email_confirmed_at is null and new.email_confirmed_at is not null)
  execute function public.handle_new_user();
