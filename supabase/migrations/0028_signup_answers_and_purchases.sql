-- 1. Sign-up fix. The form offers "Email" and "Other: <text>" for
--    "How did you hear about us?" and "Other: <text>" for the high school
--    system, but the database only allowed the fixed values, so anyone who
--    picked one of those could not create an account.
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_referral_source_check;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_referral_source_check
  CHECK (referral_source IN ('friend_referral', 'whatsapp_group', 'instagram', 'email', 'other')
         OR referral_source LIKE 'Other: %');

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_high_school_system_check;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_high_school_system_check
  CHECK (high_school_system IN ('igcse', 'american', 'thanweya_amma', 'ib', 'other')
         OR high_school_system LIKE 'Other: %');

-- 2. Students could add purchase rows for themselves. The site never does
--    this (buying goes through the Google Forms), so only the dashboard
--    (service role) writes purchases now.
DROP POLICY IF EXISTS "user inserts own purchases" ON public.purchases;
REVOKE INSERT, UPDATE, DELETE ON public.purchases FROM anon, authenticated;
