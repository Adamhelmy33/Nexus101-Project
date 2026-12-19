-- 0038: bundles in the cart. The Level 4 Physiotherapy order form has its own
-- "Discount Bundles" question, so each site bundle there maps to one answer.
-- Other levels' forms have no bundle question; their bundles tick each module
-- or test inside them instead (worked out in src/lib/cart.js).
update public.subject_visibility
   set cart_form_map = jsonb_set(cart_form_map, '{bundles}', '{
     "d1000000-0000-0000-0000-000000000001": "Physio Bundle: Cardio + Neuro",
     "d1000000-0000-0000-0000-000000000002": "Physio Bundle: Cardio + MSK",
     "d1000000-0000-0000-0000-000000000003": "Physio Bundle: Neuro + MSK",
     "d1000000-0000-0000-0000-000000000004": "Cardio + Neuro + MSK (Best Value)"
   }'::jsonb)
 where subject = 'physiotherapy' and study_level = 'level-4' and cart_form_map is not null;
