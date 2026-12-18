-- Students must not be able to change their own role (for example to 'admin').
-- Before this, the "users update own profile" policy let a signed-in user
-- update any column of their own row, role included, and is_admin() trusts
-- that column. The site itself never writes to profiles; new rows come from
-- the handle_new_user() trigger, which runs as the table owner and is not
-- affected by these grants.

revoke insert, update on public.profiles from anon, authenticated;

-- Columns a student may later edit about themselves (none of them is role or email).
grant update (name, whatsapp_number, avatar_url, high_school_system,
              is_returning_student, referral_source, major_subject,
              major_study_level, university_id)
  on public.profiles to authenticated;
