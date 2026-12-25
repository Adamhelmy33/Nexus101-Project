-- 0051: One-off announcement emails (a new module for a whole level). Rows are
-- put in email_log as 'queued' at launch; claim_emails() hands them out first,
-- inside the same daily limit, and never to a student who stopped our emails.
alter table public.email_log drop constraint email_log_kind_check, add constraint email_log_kind_check check (kind in ('release', 'reminder', 'announce'));
alter table public.email_log drop constraint email_log_status_check, add constraint email_log_status_check check (status in ('queued', 'claimed', 'sent', 'failed'));

create or replace function public.claim_emails(p_max integer default 20)
returns table (id uuid, kind text, to_email text, to_name text, payload jsonb, stop_token uuid)
language plpgsql security definer set search_path = ''
as $fn$
#variable_conflict use_column
declare
  s    public.email_settings;
  room integer;
  r    record;
begin
  perform pg_advisory_xact_lock(490049);
  select * into s from public.email_settings;
  room := least(p_max, s.daily_limit - (select count(*) from public.email_log l where l.status <> 'queued' and l.created_at > now() - interval '24 hours'));

  -- Announcements queued for a launch go first.
  for r in
    select l.id lid from public.email_log l
     where l.status = 'queued' and not exists (select 1 from public.email_prefs e where e.user_id = l.user_id and e.stopped)
     order by l.created_at, l.id limit greatest(room, 0)
  loop
    update public.email_log set status = 'claimed', created_at = now() where email_log.id = r.lid;
    room := room - 1;
  end loop;

  -- A module they asked about has been out for 30 minutes and its level is open: one email per student for all of them.
  if s.notify_on and room > 0 then
    for r in
      select i.user_id, array_agg(distinct i.id) ids,
             jsonb_agg(distinct jsonb_build_object('title', c.title, 'subject', c.subject, 'level', c.study_level)) mods
        from public.module_interest i
        join public.courses c on c.published and c.published_at between greatest(i.created_at, now() - interval '7 days') and now() - interval '30 minutes'
             and (c.id = i.course_id or (i.course_id is null and c.subject = i.subject and c.study_level = i.study_level))
        join public.subject_visibility v on v.subject = c.subject and v.study_level = c.study_level and v.visible
        join public.profiles p on p.id = i.user_id
       where i.emailed_at is null
         and not exists (select 1 from public.email_prefs e where e.user_id = i.user_id and e.stopped)
       group by i.user_id order by min(i.created_at) limit room
    loop
      update public.module_interest set emailed_at = now() where id = any (r.ids);
      insert into public.email_log (user_id, kind, payload) values (r.user_id, 'release', jsonb_build_object('modules', r.mods));
      room := room - 1;
    end loop;
  end if;

  -- A cart left for a day, not booked, everything in it still on sale, and nobody has messaged the student: one reminder, at most one in 14 days.
  if s.reminders_on and room > 0 then
    for r in
      select distinct on (d.user_id) d.user_id, d.subject, d.study_level, d.items
        from public.cart_drafts d
        join public.subject_visibility v on v.subject = d.subject and v.study_level = d.study_level and v.visible and v.booking_on_site
        join public.profiles p on p.id = d.user_id and p.role = 'student'
       where d.contacted_at is null
         and d.updated_at between now() - interval '4 days' and now() - interval '24 hours'
         and not exists (select 1 from public.bookings b where b.user_id = d.user_id and b.subject = d.subject and b.study_level = d.study_level and b.created_at >= d.updated_at)
         and not exists (select 1 from jsonb_array_elements(d.items) x
              where not exists (select 1 from public.courses c where c.published and c.subject = d.subject and c.study_level = d.study_level and c.title = x ->> 'module')
                and not exists (select 1 from public.bundles b where b.published and b.subject = d.subject and b.study_level = d.study_level and b.name = x ->> 'module'))
         and not exists (select 1 from public.email_prefs e where e.user_id = d.user_id and e.stopped)
         and not exists (select 1 from public.email_log l where l.user_id = d.user_id and l.kind = 'reminder' and l.created_at > now() - interval '14 days')
       order by d.user_id, d.updated_at desc limit room
    loop
      update public.cart_drafts set contacted_at = now() where user_id = r.user_id and subject = r.subject and study_level = r.study_level;
      insert into public.email_log (user_id, kind, payload) values (r.user_id, 'reminder', jsonb_build_object('subject', r.subject, 'level', r.study_level, 'items', r.items));
    end loop;
  end if;

  insert into public.email_prefs (user_id) select distinct l.user_id from public.email_log l where l.status = 'claimed' and l.created_at = now() on conflict do nothing;
  return query
    select l.id, l.kind, p.email, p.name, l.payload, e.token
      from public.email_log l join public.profiles p on p.id = l.user_id join public.email_prefs e on e.user_id = l.user_id
     where l.status = 'claimed' and l.created_at = now();
end
$fn$;
