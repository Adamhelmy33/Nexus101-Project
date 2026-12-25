-- 0047: Two more sign-up answers: STEM (high school system) and
-- WhatsApp approach (how did you hear about us). Run before the form offers them.
alter table public.profiles drop constraint if exists profiles_high_school_system_check;
alter table public.profiles add constraint profiles_high_school_system_check
  check (high_school_system in ('igcse', 'american', 'thanweya_amma', 'ib', 'stem', 'other') or high_school_system like 'Other: %');
alter table public.profiles drop constraint if exists profiles_referral_source_check;
alter table public.profiles add constraint profiles_referral_source_check
  check (referral_source in ('friend_referral', 'whatsapp_group', 'whatsapp_approach', 'instagram', 'email', 'other') or referral_source like 'Other: %');
