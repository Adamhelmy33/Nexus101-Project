-- 0049: "Tell me when it's out", one reminder for an unfinished booking, and the
-- emails for both. The send-emails edge function sends them from Nexus's Gmail;
-- it asks claim_emails() what is due, so nobody gets the same email twice.

-- ── Who is waiting for what ──
-- course_id null = anything new for that level.
create table if not exists public.module_interest (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  subject     text not null check (char_length(subject) <= 40),
  study_level text not null check (char_length(study_level) <= 40),
  course_id   uuid references public.courses(id) on delete cascade,
  created_at  timestamptz not null default now(),
  emailed_at  timestamptz,
  unique nulls not distinct (user_id, subject, study_level, course_id)
);
create index if not exists module_interest_course on public.module_interest (course_id) where emailed_at is null;
alter table public.module_interest enable row level security;
revoke all on public.module_interest from anon, authenticated;

-- When each module last went live, so an email never follows an old or accidental switch.
alter table public.courses add column if not exists published_at timestamptz;
create or replace function public.nexus_stamp_published()
returns trigger language plpgsql set search_path = ''
as $fn$
begin
  if new.published and (tg_op = 'INSERT' or not old.published) then new.published_at := now();
  elsif not new.published then new.published_at := null;
  end if;
  return new;
end
$fn$;
drop trigger if exists nexus_stamp_published on public.courses;
create trigger nexus_stamp_published before insert or update of published on public.courses
  for each row execute function public.nexus_stamp_published();

-- The modules of one level that are not out yet: titles only, no prices, and whether the student is waiting.
create or replace function public.upcoming_modules(p_subject text, p_level text)
returns table (course_id uuid, title text, waiting boolean)
language sql stable security definer set search_path = ''
as $fn$
  select c.id, c.title, exists (select 1 from public.module_interest i where i.user_id = auth.uid() and i.course_id = c.id and i.emailed_at is null)
    from public.courses c
   where auth.uid() is not null and c.subject = p_subject and c.study_level = p_level and not c.published
  union all
  select null, null, exists (select 1 from public.module_interest i where i.user_id = auth.uid() and i.subject = p_subject and i.study_level = p_level and i.course_id is null and i.emailed_at is null)
   where auth.uid() is not null
   order by 2 nulls last
$fn$;

create or replace function public.set_interest(p_subject text, p_level text, p_course uuid, p_on boolean)
returns void language plpgsql security definer set search_path = ''
as $fn$
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  if not p_on then
    delete from public.module_interest where user_id = auth.uid() and subject = p_subject and study_level = p_level and course_id is not distinct from p_course;
    return;
  end if;
  if p_course is null then
    if not exists (select 1 from public.subject_visibility v where v.subject = p_subject and v.study_level = p_level) then raise exception 'unknown level'; end if;
  elsif not exists (select 1 from public.courses c where c.id = p_course and c.subject = p_subject and c.study_level = p_level and not c.published) then
    raise exception 'this module is already out';
  end if;
  insert into public.module_interest as i (user_id, subject, study_level, course_id) values (auth.uid(), p_subject, p_level, p_course)
  on conflict (user_id, subject, study_level, course_id) do update set created_at = now(), emailed_at = null where i.emailed_at is not null;
  -- Asking again counts as wanting our emails again.
  update public.email_prefs set stopped = false where user_id = auth.uid();
end
$fn$;

create or replace function public.interest_counts()
returns table (subject text, study_level text, course_id uuid, title text, published boolean, waiting bigint, emailed bigint)
language sql stable security definer set search_path = ''
as $fn$
  select i.subject, i.study_level, i.course_id, c.title, c.published, count(*) filter (where i.emailed_at is null), count(*) filter (where i.emailed_at is not null)
    from public.module_interest i left join public.courses c on c.id = i.course_id
   where public.is_admin()
   group by 1, 2, 3, 4, 5 order by 6 desc, 7 desc, 4
$fn$;

-- ── Emails ──
create table if not exists public.email_settings (
  only_row     boolean primary key default true check (only_row),
  notify_on    boolean not null default false,
  reminders_on boolean not null default false,
  daily_limit  integer not null default 150 check (daily_limit between 0 and 400)
);
insert into public.email_settings default values on conflict do nothing;
alter table public.email_settings enable row level security;
revoke all on public.email_settings from anon, authenticated;
grant select, update (notify_on, reminders_on) on public.email_settings to authenticated;
drop policy if exists "admins read email settings" on public.email_settings;
create policy "admins read email settings" on public.email_settings for select to authenticated using (public.is_admin());
drop policy if exists "admins change email settings" on public.email_settings;
create policy "admins change email settings" on public.email_settings for update to authenticated using (public.is_admin()) with check (public.is_admin());

create table if not exists public.email_prefs (
  user_id uuid primary key references auth.users(id) on delete cascade,
  token   uuid not null unique default gen_random_uuid(),
  stopped boolean not null default false
);
alter table public.email_prefs enable row level security;
revoke all on public.email_prefs from anon, authenticated;

create table if not exists public.email_log (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  kind       text not null check (kind in ('release', 'reminder')),
  created_at timestamptz not null default now(),
  payload    jsonb not null,
  status     text not null default 'claimed' check (status in ('claimed', 'sent', 'failed')),
  error      text
);
create index if not exists email_log_time on public.email_log (created_at);
create index if not exists email_log_user on public.email_log (user_id, kind, created_at);
alter table public.email_log enable row level security;
revoke all on public.email_log from anon, authenticated;
grant select on public.email_log to authenticated;
drop policy if exists "admins read email log" on public.email_log;
create policy "admins read email log" on public.email_log for select to authenticated using (public.is_admin());

-- What to send now. Everything it returns is marked as claimed first.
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
  room := least(p_max, s.daily_limit - (select count(*) from public.email_log l where l.created_at > now() - interval '24 hours'));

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

create or replace function public.stop_emails(p_token uuid)
returns boolean language plpgsql security definer set search_path = ''
as $fn$
begin
  update public.email_prefs set stopped = true where token = p_token;
  return found;
end
$fn$;

revoke execute on function public.upcoming_modules(text, text), public.set_interest(text, text, uuid, boolean), public.interest_counts(),
  public.claim_emails(integer), public.stop_emails(uuid), public.nexus_stamp_published() from public, anon, authenticated;
grant execute on function public.upcoming_modules(text, text), public.set_interest(text, text, uuid, boolean), public.interest_counts() to authenticated;
grant execute on function public.stop_emails(uuid) to anon, authenticated;
grant execute on function public.claim_emails(integer) to service_role;
grant select, update on public.email_log to service_role;
