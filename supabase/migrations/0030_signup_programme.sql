-- Sign-up now asks for the exact University of Hertfordshire (GAF) major and year.
-- programme / programme_level keep what the student picked; major_subject / major_study_level
-- keep the Nexus 101 track (empty when Nexus doesn't teach that major yet).
begin;

alter table public.profiles add column if not exists programme text;
alter table public.profiles add column if not exists programme_level text;

alter table public.profiles drop constraint if exists profiles_programme_check;
alter table public.profiles add constraint profiles_programme_check
  check (programme is null or (char_length(programme) <= 120 and (programme ~ '^[a-z0-9-]{2,40}$' or programme like 'Other: %')));

alter table public.profiles drop constraint if exists profiles_programme_level_check;
alter table public.profiles add constraint profiles_programme_level_check
  check (programme_level is null or programme_level in ('ifp','level-4','level-5','level-6','level-7'));

alter table public.profiles drop constraint if exists profiles_major_study_level_check;
alter table public.profiles add constraint profiles_major_study_level_check
  check (major_study_level in ('ifp','level-4','level-5','level-6','level-7'));

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path to 'public' as $function$
begin
  insert into public.profiles (
    id, email, name, role, whatsapp_number, is_returning_student, referral_source,
    high_school_system, major_subject, major_study_level, programme, programme_level
  ) values (
    new.id, new.email,
    coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    'student',
    new.raw_user_meta_data->>'whatsapp_number',
    (new.raw_user_meta_data->>'is_returning_student')::boolean,
    new.raw_user_meta_data->>'referral_source',
    new.raw_user_meta_data->>'high_school_system',
    nullif(new.raw_user_meta_data->>'major_subject', ''),
    nullif(new.raw_user_meta_data->>'major_study_level', ''),
    nullif(new.raw_user_meta_data->>'programme', ''),
    nullif(new.raw_user_meta_data->>'programme_level', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$function$;

commit;
