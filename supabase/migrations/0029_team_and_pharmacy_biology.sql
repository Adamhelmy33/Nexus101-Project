-- Nexus 101: Migration 0029. Team and Pharmacy store changes (Dec 18).
-- 1. Remove Ahmed Alaa Mohamed Ali (ins-10, Biology instructor) from the site.
-- 2. Hide everything Biology-related in the Pharmacy store: the Biology 1 and
--    Biology 2 modules and every Pharmacy bundle that includes Biology.
--    These are hidden (published = false), not deleted, so they can come back.
-- 3. Add Yassen Moustafa Olwi as the Neuroscience 2 instructor.
begin;

delete from course_instructors
 where instructor_id in (select id from instructors where slug = 'ins-10' or name ilike 'Ahmed Alaa%');
delete from instructor_universities
 where instructor_id in (select id from instructors where slug = 'ins-10' or name ilike 'Ahmed Alaa%');
delete from instructors where slug = 'ins-10' or name ilike 'Ahmed Alaa%';

update courses set published = false
 where subject = 'pharmacy' and (title ilike '%biology%' or slug ilike '%bio%');
update bundles set published = false
 where subject = 'pharmacy' and name ilike '%biology%';

insert into instructors (id, slug, name, role, subject, photo_url, initials, bio)
values (
  'c1000000-0000-0000-0000-000000000022',
  'ins-22',
  'Yassen Moustafa Olwi',
  'Neuroscience 2 Instructor',
  'Neuroscience 2 (Physiotherapy Level 5)',
  null,
  'YO',
  'Yassen is a physiotherapy instructor at Nexus 101, focusing on Level 5 modules for students at the University of Hertfordshire hosted by GAF. His experience includes delivering a Continuing Medical Education (CME) session at El Nas Hospital. In his teaching, he aims to make complex topics clear and practical, linking theory to real patient situations and encouraging students to ask questions and think clinically.'
)
on conflict (slug) do update
  set name = excluded.name, role = excluded.role, subject = excluded.subject,
      initials = excluded.initials, bio = excluded.bio;

insert into instructor_universities (instructor_id, university_id)
select i.id, u.id from instructors i, universities u
 where i.slug = 'ins-22' and u.slug = 'uh'
on conflict do nothing;

commit;
