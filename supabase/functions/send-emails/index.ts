// Sends release notices and booking reminders from Nexus's Gmail. pg_cron calls
// it every 15 minutes with the key in server_settings ('email_key').
// claim_emails() decides who gets what; this only writes and sends them.
// Port 465, because Supabase blocks 25 and 587. The Gmail app password is the
// secret GMAIL_APP_PASSWORD, never in git.
import { createClient } from 'npm:@supabase/supabase-js@2'
import nodemailer from 'npm:nodemailer@6'
import { compose } from './text.js'

const FROM = 'nexus101uh@gmail.com'
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  const { data: key } = await db.from('server_settings').select('value').eq('name', 'email_key').maybeSingle()
  if (!key || req.headers.get('x-key') !== key.value) return json(403, { error: 'Not allowed' })
  const pass = (Deno.env.get('GMAIL_APP_PASSWORD') || '').replace(/\s/g, '')
  if (!pass) return json(503, { error: 'GMAIL_APP_PASSWORD is not set' })

  const mail = nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user: FROM, pass } })
  // Sign in before claiming anything, so a wrong password costs no student their email.
  try { await mail.verify() } catch (e) { console.error('Gmail sign-in failed', e); return json(502, { error: 'Gmail sign-in failed' }) }

  const { data, error } = await db.rpc('claim_emails', { p_max: 20 })
  if (error) return json(500, { error: error.message })
  let sent = 0
  for (const e of data || []) {
    const m = compose(e)
    try {
      await mail.sendMail({ from: `Nexus 101 <${FROM}>`, to: e.to_email, subject: m.subject, text: m.text, html: m.html, headers: { 'List-Unsubscribe': `<${m.stop}>` } })
      sent++
      await db.from('email_log').update({ status: 'sent' }).eq('id', e.id)
    } catch (err) {
      await db.from('email_log').update({ status: 'failed', error: String(err).slice(0, 300) }).eq('id', e.id)
    }
  }
  mail.close()
  return json(200, { due: data?.length || 0, sent })
})
