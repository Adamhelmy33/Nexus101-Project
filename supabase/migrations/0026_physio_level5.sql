-- Allow "Level 5" (level-5) as a study level, for Physiotherapy Level 5 sign-ups.
-- Run this in the Supabase SQL editor BEFORE the website update goes live,
-- otherwise new Level 5 sign-ups fail.

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_major_study_level_check;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_major_study_level_check
  CHECK (major_study_level IN ('ifp', 'level-4', 'level-5'));

-- Lets the admin page show/hide Physiotherapy Level 5 like the other levels.
ALTER TABLE public.subject_visibility DROP CONSTRAINT IF EXISTS subject_visibility_study_level_check;
ALTER TABLE public.subject_visibility
  ADD CONSTRAINT subject_visibility_study_level_check
  CHECK (study_level IN ('ifp', 'level-4', 'level-5'));
