-- 0050: Calls the send-emails edge function every 15 minutes, only while one of
-- its switches is on. The key is made here and kept in server_settings.
create extension if not exists pg_net;
create extension if not exists pg_cron;
insert into public.server_settings (name, value)
select 'email_key', encode(extensions.gen_random_bytes(24), 'hex')
where not exists (select 1 from public.server_settings where name = 'email_key');
select cron.schedule('send-emails', '*/15 * * * *', $job$
  select net.http_post(
    url := 'https://dtjracqlythyesfwaeqs.supabase.co/functions/v1/send-emails',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-key', s.value),
    body := '{}'::jsonb, timeout_milliseconds := 60000)
  from public.server_settings s, public.email_settings e
  where s.name = 'email_key' and (e.notify_on or e.reminders_on)
$job$);
