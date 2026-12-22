// Receives a booking from the website: checks it, prices it from the database,
// saves it, then hands the finished sheet row to Make.com. With quote: true it
// only answers with the price, which the booking page shows before payment.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { PAYMENT_METHODS, TABS, sheetRow } from './sheet.js'
import { BookingError, priceBooking } from './price.js'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const egp = (n: unknown) => `${Number(n).toLocaleString('en')} EGP`

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })

function emailHtml(b: any, tab: string, receipt: string) {
  const lines = b.lines.map((l: any) => `<li>${esc(l.title)}: ${esc(l.pick)}, ${egp(l.price)}${l.price < l.full ? ` (full price ${egp(l.full)}, ${esc(l.reason)})` : ''}</li>`).join('')
  return `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#1c2b4a">
<p><strong>${esc(b.student_name)}</strong> sent a booking for ${esc(tab)}.</p><ul>${lines}</ul>
<p>Expect <strong>${egp(b.total_egp)}</strong> by ${esc(b.payment_method)} from ${esc(b.transfer_from)}.${b.code ? ` Code used: ${esc(b.code)}.` : ''}</p>
<p>${esc(b.student_email)}<br>WhatsApp ${esc(b.whatsapp)}</p>
<p><a href="${esc(receipt)}">Open the receipt</a></p>
<p>If the payment is right, type Verified on this student's row in Season Master (tab ${esc(tab)}).</p></div>`
}

/* Sends one saved booking to Make and records whether the sheet took it.
   Make skips a booking whose code is already in the sheet, so this can be
   repeated without writing a second row. */
async function sendToSheet(b: any) {
  const key = `${b.subject}/${b.study_level}`
  const tab = TABS[key as keyof typeof TABS].tab
  const lock = crypto.randomUUID()
  try {
    const { data: hook } = await db.from('server_settings').select('value').eq('name', 'make_booking_url').maybeSingle()
    if (!hook) throw new Error('The Make address is not set')
    const { data: link, error } = await db.storage.from('receipts').createSignedUrl(b.receipt_path, 60 * 60 * 24 * 365)
    if (error) throw error
    const time = new Date(b.created_at).toLocaleString('sv-SE', { timeZone: 'Africa/Cairo' })
    const row = sheetRow(key, {
      time, name: b.student_name, email: b.student_email, phone: b.whatsapp,
      method: b.payment_method, from: b.transfer_from, receipt: link.signedUrl,
    }, b.answers, b.bundle_name)
    // One booking at a time, so two never land on the same row.
    let mine = false
    for (let i = 0; i < 40 && !mine; i++) {
      if (i) await new Promise((r) => setTimeout(r, 700))
      mine = (await db.rpc('take_sheet_lock', { p_holder: lock })).data === true
    }
    if (!mine) throw new Error('Other bookings were being written')
    const res = await fetch(hook.value, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: b.grant_token, tab, row_json: JSON.stringify(row),
        subject: `New booking: ${b.student_name}, ${egp(b.total_egp)} (${tab})`, html: emailHtml(b, tab, link.signedUrl),
      }),
      signal: AbortSignal.timeout(30000),
    })
    const text = (await res.text()).trim()
    // Only Make's own "written" answer counts; "Accepted" just means it was queued.
    if (!res.ok || text !== 'written') throw new Error(`Make answered ${res.status} ${text.slice(0, 120)}`)
    await db.from('bookings').update({ sheet_status: 'written', sheet_error: null }).eq('id', b.id)
    return true
  } catch (err) {
    await db.from('bookings').update({ sheet_status: 'failed', sheet_error: String((err as Error)?.message || err).slice(0, 300) }).eq('id', b.id)
    return false
  } finally {
    await db.from('sheet_lock').update({ holder: null }).eq('holder', lock)
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return reply(405, { error: 'POST only' })
  try {
    const body = await req.json().catch(() => null)
    // Make reports a folder it just shared. The booking's one-time code is the proof.
    if (body?.grant) {
      const g = body.grant
      if (!UUID.test(g.token || '') || !g.module || !g.item || !g.drive_id) return reply(400, { error: 'Missing details.' })
      const { error } = await db.rpc('grant_booking_access', {
        p_token: g.token, p_module: String(g.module), p_item: String(g.item), p_drive_id: String(g.drive_id), p_is_file: g.is_file === true,
      })
      return error ? reply(403, { error: 'Not accepted.' }) : reply(200, { ok: true })
    }
    const token = (req.headers.get('Authorization') || '').replace(/^Bearer /, '')
    const { data: { user } } = await db.auth.getUser(token)
    if (!user?.email) return reply(401, { error: 'Please sign in again, then send your booking.' })
    if (!body || (!body.quote && !UUID.test(body.id || ''))) return reply(400, { error: 'Something is missing. Refresh the page and try again.' })
    const { data: profile } = await db.from('profiles').select('name, email, role, whatsapp_number').eq('id', user.id).maybeSingle()
    const isAdmin = profile?.role === 'admin'

    if (body.resend === true) {
      if (!isAdmin) return reply(403, { error: 'Admins only.' })
      const { data: b } = await db.from('bookings').select('*').eq('id', body.id).neq('sheet_status', 'written').maybeSingle()
      if (!b) return reply(409, { error: 'This booking is already in the sheet.' })
      return reply(200, { ok: await sendToSheet(b) })
    }

    // The same booking sent twice (a double tap, a lost connection) is saved once.
    if (!body.quote) {
      const { data: before } = await db.from('bookings').select('id, total_egp').eq('id', body.id).eq('user_id', user.id).maybeSingle()
      if (before) return reply(200, { ok: true, total: Number(before.total_egp) })
    }

    const subject = String(body.subject || ''), level = String(body.level || '')
    // The signed-in address, not the profile, decides discounts and Drive access.
    const email = user.email.toLowerCase()
    const [lv, cs, bs, ds, rs, pc] = await Promise.all([
      db.from('subject_visibility').select('booking_on_site').eq('subject', subject).eq('study_level', level).maybeSingle(),
      db.from('courses').select('id, slug, title, subject, study_level, published, bundle_price_egp, course_items(id, title, price_egp, published)').eq('subject', subject).eq('study_level', level),
      db.from('bundles').select('id, name, subject, study_level, price_egp, published, bundle_components(course_id, item_id)').eq('subject', subject).eq('study_level', level),
      db.rpc('student_discounts', { p_email: email }),
      db.from('referral_settings').select('enabled').eq('id', 1).maybeSingle(),
      db.from('promo_codes').select('code', { count: 'exact', head: true }).eq('kind', 'promo').eq('active', true),
    ])
    if (cs.error || bs.error || ds.error) throw cs.error || bs.error || ds.error
    // Admins can book on any level, to test before students see it.
    if (!lv.data?.booking_on_site && !isAdmin) throw new BookingError('Booking on the website is not open for this level.')
    const typed = String(body.code || '').trim().slice(0, 30)
    let code: any = null
    if (typed) {
      const { data, error } = await db.rpc('check_code', { p_email: email, p_phone: profile?.whatsapp_number || '', p_code: typed })
      if (error) throw error
      code = data?.[0]
      // While booking, a code that stopped working must not change the price silently.
      if (!code?.ok && !body.quote) throw new BookingError(`${code?.message || 'This code is not correct.'} Remove the code and check your total before you pay.`)
    }
    const discounts = code?.ok ? [...ds.data, { ...code, source: `code:${code.code}` }] : ds.data
    const p = priceBooking(`${subject}/${level}`, body.picks, cs.data, bs.data, discounts)
    if (body.quote) return reply(200, { lines: p.lines.map(({ title, pick, price, full, reason }: any) => ({ title, pick, price, full, reason })), total: p.total, full: p.full,
      codes: !!rs.data?.enabled || (pc.count || 0) > 0,
      code: typed ? { ok: !!code?.ok, code: code?.code, message: code?.message, used: p.lines.some((l: any) => l.source === `code:${code?.code}`) } : null })

    const from = String(body.transferFrom || '').trim()
    const phone = String(body.whatsapp || '').trim()
    if (!PAYMENT_METHODS.includes(body.paymentMethod)) throw new BookingError('Choose how you paid.')
    if (from.length < 3 || from.length > 100) throw new BookingError('Enter the phone number or account name you paid from.')
    if (!/^(01[0125]\d{8}|\+[1-9]\d{7,14})$/.test(phone)) throw new BookingError('Enter a correct WhatsApp number.')
    if (!new RegExp(`^${user.id}/${body.id}\\.(jpg|png|webp|heic|pdf)$`).test(body.receiptPath || '')) throw new BookingError('Upload your payment receipt.')
    const { data: files } = await db.storage.from('receipts').list(user.id, { search: body.id })
    if (!files?.length) throw new BookingError('Your receipt did not upload. Choose it again.')
    const since = new Date(Date.now() - 86400000).toISOString()
    const { count } = await db.from('bookings').select('id', { count: 'exact', head: true }).eq('user_id', user.id).gt('created_at', since)
    if ((count || 0) >= 10) throw new BookingError('You sent many bookings today. Message us on WhatsApp.')
    if (Number(body.total) !== p.total) {
      return reply(409, { changed: true, error: `The price changed while you were booking. The total is now ${egp(p.total)}. If you already paid ${egp(body.total)}, message us on WhatsApp before you send this.` })
    }

    const { data: b, error } = await db.from('bookings').insert({
      id: body.id, user_id: user.id, student_name: profile?.name || email, student_email: email,
      whatsapp: phone, subject, study_level: level, lines: p.lines, answers: p.answers, bundle_name: p.bundleName,
      full_egp: p.full, total_egp: p.total, payment_method: body.paymentMethod, transfer_from: from, receipt_path: body.receiptPath, code: code?.code || null,
    }).select('*').single()
    if (error) throw error
    // The booking is safe from here on. A sheet problem shows in the admin page.
    await sendToSheet(b)
    return reply(200, { ok: true, total: p.total })
  } catch (err) {
    if (err instanceof BookingError) return reply(400, { error: err.message })
    console.error(err)
    return reply(500, { error: 'We could not save your booking. Try again, or message us on WhatsApp.' })
  }
})
