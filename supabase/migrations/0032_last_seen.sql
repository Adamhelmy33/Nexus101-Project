-- Real "active viewers" for the admin portal.
-- Before this, the count lived in each browser's localStorage, so the admin only
-- ever saw themselves. Now each signed-in page calls touch_last_seen() about once a
-- minute while it is open and visible, and the admin page counts profiles seen in
-- the last few minutes. Applied in production on 2026-12-18.
--
-- Students still can't update profiles.last_seen_at directly (0027 limits which
-- columns they may update); only this function writes it, and only for their own row.

alter table public.profiles add column if not exists last_seen_at timestamptz;

create or replace function public.touch_last_seen(online boolean default true)
returns void
language sql
security definer
set search_path = public
as $$
  update public.profiles
     set last_seen_at = case when online then now() else null end
   where id = auth.uid()
     and (not online
          or last_seen_at is null
          or last_seen_at < now() - interval '30 seconds');
$$;

revoke all on function public.touch_last_seen(boolean) from public, anon;
grant execute on function public.touch_last_seen(boolean) to authenticated;
