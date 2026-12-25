-- 0046: News on the home page.
-- Admins write the news (admin portal → News). The home page shows every item
-- that is published and inside its dates, and leads with the first one.
create table if not exists public.site_news (
  id           uuid primary key default gen_random_uuid(),
  title        text not null check (char_length(title) between 1 and 120),
  body         text check (body is null or char_length(body) <= 220),
  button_label text not null default 'Open' check (char_length(button_label) between 1 and 30),
  -- A page on this site ("/store/uh/...") or an https link.
  href         text not null check (char_length(href) <= 500 and (href ~ '^/([^/\\[:space:]][^\\[:space:]]*)?$' or href ~ '^https://[^[:space:]]+$')),
  -- A YouTube link (its picture is used) or an https picture. Empty: the subject's own picture.
  image_url    text check (image_url is null or (char_length(image_url) <= 500 and image_url ~ '^https://[^[:space:]]+$')),
  -- Who it is for. Empty subject: everyone. Empty level: every year of that subject.
  subject      text check (subject in ('engineering', 'physiotherapy', 'pharmacy')),
  study_level  text check (study_level in ('ifp', 'level-4', 'level-5')),
  starts_on    date not null default (now() at time zone 'Africa/Cairo')::date,
  ends_on      date,
  position     integer not null default 0,
  published    boolean not null default true,
  opens        integer not null default 0,
  created_at   timestamptz not null default now(),
  check (ends_on is null or ends_on >= starts_on),
  check (study_level is null or subject is not null)
);

create or replace function public.news_is_live(n public.site_news)
returns boolean language sql stable set search_path = ''
as $fn$
  select n.published
     and n.starts_on <= (now() at time zone 'Africa/Cairo')::date
     and (n.ends_on is null or n.ends_on >= (now() at time zone 'Africa/Cairo')::date)
$fn$;

alter table public.site_news enable row level security;
drop policy if exists "anyone reads live news" on public.site_news;
drop policy if exists "admins add news"    on public.site_news;
drop policy if exists "admins edit news"   on public.site_news;
drop policy if exists "admins delete news" on public.site_news;
create policy "anyone reads live news" on public.site_news
  for select using (public.news_is_live(site_news) or public.is_admin());
create policy "admins add news" on public.site_news
  for insert with check (public.is_admin());
create policy "admins edit news" on public.site_news
  for update using (public.is_admin()) with check (public.is_admin());
create policy "admins delete news" on public.site_news
  for delete using (public.is_admin());
revoke all on public.site_news from anon, authenticated;
grant select on public.site_news to anon, authenticated;
grant insert, update, delete on public.site_news to authenticated;

-- Which news item brought each new account. One row per student, ever.
create table if not exists public.site_news_signups (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  news_id    uuid not null references public.site_news(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists site_news_signups_news on public.site_news_signups (news_id);
alter table public.site_news_signups enable row level security;
revoke all on public.site_news_signups from anon, authenticated;

create or replace function public.news_opened(p_id uuid)
returns void language sql security definer set search_path = ''
as $fn$
  update public.site_news n set opens = n.opens + 1 where n.id = p_id and public.news_is_live(n)
$fn$;

-- Counts only an account made in the last hour, and only once.
create or replace function public.news_signup(p_id uuid)
returns void language plpgsql security definer set search_path = ''
as $fn$
begin
  if not exists (select 1 from auth.users u where u.id = auth.uid() and u.created_at > now() - interval '1 hour') then return; end if;
  insert into public.site_news_signups (user_id, news_id)
  select auth.uid(), n.id from public.site_news n where n.id = p_id
  on conflict (user_id) do nothing;
end
$fn$;

create or replace function public.news_signup_counts()
returns table (news_id uuid, signups bigint) language sql stable security definer set search_path = ''
as $fn$
  select s.news_id, count(*) from public.site_news_signups s where public.is_admin() group by s.news_id
$fn$;

revoke execute on function public.news_opened(uuid), public.news_signup(uuid), public.news_signup_counts() from public, anon, authenticated;
grant execute on function public.news_opened(uuid) to anon, authenticated;
grant execute on function public.news_signup(uuid), public.news_signup_counts() to authenticated;

-- First item.
insert into public.site_news (title, body, button_label, href, image_url, subject, study_level, position)
select 'Level 5 Physiotherapy revisions, now available',
       'Free Neuroscience 2 OSCE revisions: Parkinson''s disease, multiple sclerosis and Duchenne.',
       'Watch free', '/store/uh/physiotherapy/level-5', 'https://youtu.be/LJ-PMhKvUJE', 'physiotherapy', 'level-5', 1
where not exists (select 1 from public.site_news);
