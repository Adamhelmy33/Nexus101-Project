import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Check, Copy, ExternalLink, Loader2, Upload } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { callBooking } from '../lib/booking'
import { useCart, groupByLevel, clearLevel } from '../lib/cart'
import { normalisePhone } from '../lib/validate'
import { UH_SUBJECTS, WHATSAPP_NUMBER } from '../data/constants'
import Price from '../components/Price'
import PageHead from '../components/PageScene'
import InviteCard from '../components/InviteCard'
import SuggestAdd from '../components/SuggestAdd'
import { saveCart } from '../lib/cartSync'
import { savedCode, saveCode } from '../lib/referral'
import { PAYMENT_METHODS } from '../../supabase/functions/submit-booking/sheet.js'

const TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic', 'application/pdf': 'pdf' }
const input = 'w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-base text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-500'
const egp = (n) => `${Number(n || 0).toLocaleString('en')} EGP`

const rise = (delay = 0) => ({ initial: { opacity: 0, y: 24 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '-40px' }, transition: { duration: 0.45, delay, ease: [0.22, 1, 0.36, 1] } })

/* How far the booking is: a line that fills and a tick that pops as each part is finished. */
function Progress({ steps }) {
  const now = steps.findIndex(s => !s.ok)
  const last = now < 0 ? steps.length - 1 : now
  return (
    <ol className="relative flex justify-between mt-6" aria-label="Booking steps">
      <span className="absolute top-4 left-4 right-4 h-1 rounded-full bg-white/20" aria-hidden="true">
        <motion.span className="block h-full rounded-full origin-left" style={{ background: '#f0a500' }} initial={false} animate={{ scaleX: last / (steps.length - 1) }} transition={{ type: 'spring', stiffness: 120, damping: 20 }} />
      </span>
      {steps.map((s, i) => (
        <li key={s.label} className="relative flex flex-col items-center w-16 first:items-start last:items-end" aria-current={i === now ? 'step' : undefined}>
          <motion.span key={String(s.ok)} initial={s.ok ? { scale: 0.4 } : false} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 14 }}
            className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold"
            style={s.ok || i === now ? { background: '#f0a500', color: '#0a1628' } : { background: '#24406f', color: '#ffffff' }}>
            {s.ok ? <Check className="w-5 h-5" strokeWidth={3} /> : i + 1}
          </motion.span>
          <span className="text-xs text-white mt-1.5 whitespace-nowrap">{s.label}<span className="sr-only">{s.ok ? ', done' : ''}</span></span>
        </li>
      ))}
    </ol>
  )
}

function Card({ title, children }) {
  return (
    <motion.section {...rise()} className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm space-y-4">
      <h2 className="text-lg font-bold text-gray-900">{title}</h2>
      {children}
    </motion.section>
  )
}

function Labelled({ label, hint, children }) {
  return (
    <label className="block">
      <span className="block text-sm font-semibold text-gray-800 mb-1.5">{label}</span>
      {children}
      {hint && <span className="block text-xs text-gray-500 mt-1.5">{hint}</span>}
    </label>
  )
}

/* The booking form: the same details the Google forms asked for. Prices and
   the sheet row are worked out by the submit-booking function, not here. */
export default function Book() {
  const { subject, track } = useParams()
  const { user } = useAuth()
  const cart = useCart()
  const group = groupByLevel(cart).find(g => g.subject === subject && g.level === track)
  const s = UH_SUBJECTS.find(x => x.id === subject)
  const label = s ? `${s.label} · ${s.tracks.find(t => t.id === track)?.label || track}` : ''

  const [pay, setPay] = useState(null)
  const [phone, setPhone] = useState('')
  const [method, setMethod] = useState('')
  const [from, setFrom] = useState('')
  const [file, setFile] = useState(null)
  const [agree, setAgree] = useState(false)
  const [state, setState] = useState({ status: 'idle', error: '' })
  const [copied, setCopied] = useState(false)
  const [done, setDone] = useState(null)
  // The price, worked out by the server: { lines, total, full } or { error }
  const [quote, setQuote] = useState(null)
  // One id per booking, so sending it twice never books twice.
  const id = useRef(crypto.randomUUID())
  const uploaded = useRef(null)
  const errorRef = useRef(null)

  useEffect(() => {
    supabase.from('payment_details').select('method, number, shown_as, link')
      .then(({ data }) => setPay(Object.fromEntries((data || []).map(r => [r.method, r]))))
    supabase.from('profiles').select('whatsapp_number').eq('id', user.id).maybeSingle()
      .then(({ data }) => setPhone(p => p || data?.whatsapp_number || ''))
  }, [user.id])
  useEffect(() => { if (state.error) errorRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }) }, [state.error])

  const preview = useMemo(() => (file && file.type.startsWith('image/') && file.type !== 'image/heic' ? URL.createObjectURL(file) : null), [file])
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

  const picks = (group?.items || []).map(i => (i.bundleId ? { bundleId: i.bundleId } : { courseSlug: i.courseSlug, itemId: i.itemId || null }))
  const picksKey = JSON.stringify(picks)
  const [typed, setTyped] = useState(savedCode)
  const [code, setCode] = useState(typed)   // the code that is applied
  async function getQuote() {
    setQuote(null)
    const { data, error } = await callBooking({ quote: true, subject, level: track, picks, code })
    const body = error ? await error.context?.json?.().catch(() => null) : null
    setQuote(error ? { error: body?.error || 'We could not load your price. Check your connection.' } : data)
  }
  useEffect(() => { if (picks.length) getQuote() }, [picksKey, code, subject, track, user.id])
  // Reaching this page is noted, so an unfinished booking can be followed up.
  useEffect(() => { if (group && !user.isAdmin) saveCart(subject, track, group.items, true) }, [picksKey, user.id])
  const chosen = method ? pay?.[method] : null

  function applyCode() {
    const c = typed.trim().toUpperCase()
    setTyped(c)
    setCode(c)
  }

  function pickFile(e) {
    const f = e.target.files?.[0]
    if (!f) return
    if (!TYPES[f.type]) return setState({ status: 'idle', error: 'The receipt must be a photo, a screenshot or a PDF.' })
    if (f.size > 10 * 1024 * 1024) return setState({ status: 'idle', error: 'The receipt is bigger than 10 MB. Take a screenshot of it and upload that.' })
    uploaded.current = null
    id.current = crypto.randomUUID()
    setFile(f)
    setState({ status: 'idle', error: '' })
  }

  async function submit(e) {
    e.preventDefault()
    if (state.status === 'sending' || !quote?.lines) return
    const fail = (error) => setState({ status: 'idle', error })
    const p = normalisePhone(phone)
    if (typed.trim().toUpperCase() !== code) return fail('Press Apply to use your code, or clear it.')
    if (!p.ok) return fail(p.error)
    if (!method) return fail('Choose how you paid.')
    if (from.trim().length < 3) return fail('Enter the phone number or account name you paid from.')
    if (!file) return fail('Upload your payment receipt.')
    if (!agree) return fail('Tick the box to agree to the Terms and the Refund Policy.')

    setState({ status: 'sending', error: '' })
    try {
      const path = `${user.id}/${id.current}.${TYPES[file.type]}`
      if (uploaded.current !== path) {
        const up = await supabase.storage.from('receipts').upload(path, file, { contentType: file.type })
        if (up.error && !/exists/i.test(up.error.message)) return fail('Your receipt did not upload. Check your connection and try again.')
        uploaded.current = path
      }
      const { data, error } = await callBooking({
        id: id.current, subject, level: track, whatsapp: p.phone, paymentMethod: method,
        transferFrom: from.trim(), receiptPath: path, total: quote.total, picks, code: quote.code?.ok ? code : '',
      })
      if (error) {
        const body = await error.context?.json?.().catch(() => null)
        if (body?.changed) getQuote()
        return fail(body?.error || 'We could not send your booking. Check your connection and press the button again.')
      }
      setDone({ total: data.total, lines: quote.lines })
      clearLevel(group.key)
      saveCode('')
      window.scrollTo(0, 0)
    } catch {
      fail('We could not send your booking. Check your connection and press the button again.')
    }
  }

  async function copy(text) {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2500) } catch { /* they can type it */ }
  }

  const shell = (children) => (
    <div className="min-h-screen" style={{ background: '#f8faff' }}>
      <PageHead key={done ? 'done' : 'form'} major={subject} cheer={!!done} width="max-w-2xl" className="pt-28 pb-8">
        <motion.h1 initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="text-3xl sm:text-4xl font-bold text-white" style={{ fontFamily: 'Playfair Display, serif' }}>{done ? 'Booking received' : 'Complete your booking'}</motion.h1>
        {label && <p className="text-white/80 mt-1">{label}</p>}
        {group && !done && (
          <Progress steps={[
            { label: 'Modules', ok: !!quote?.lines },
            { label: 'Details', ok: normalisePhone(phone).ok },
            { label: 'Payment', ok: !!method && from.trim().length >= 3 },
            { label: 'Receipt', ok: !!file },
          ]} />
        )}
      </PageHead>
      <div className="max-w-2xl mx-auto px-4 py-6 pb-28 space-y-5">{children}</div>
    </div>
  )

  if (done) return shell(
    <motion.section {...rise()} className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
      <svg viewBox="0 0 52 52" className="w-16 h-16 mb-3" fill="none" stroke="#059669" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <motion.circle cx="26" cy="26" r="23" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.7, ease: 'easeOut' }} />
        <motion.path d="M15 27l8 8 15-17" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.4, delay: 0.6, ease: 'easeOut' }} />
      </svg>
      <p className="text-gray-900 font-semibold text-lg mb-1">We have your booking and receipt.</p>
      <p className="text-gray-600 mb-4">We check each payment by hand. Once yours is confirmed, we email <strong className="break-all">{user.email}</strong> and your folders open in My modules.</p>
      <ul className="text-sm text-gray-700 mb-5 space-y-1">
        {done.lines.map((l, i) => <li key={i}>{l.title}: {l.pick}</li>)}
        <li className="font-semibold pt-1">Total: {egp(done.total)}</li>
      </ul>
      <Link to="/my-modules" className="btn-primary">Go to My modules</Link>
      <div className="mt-6"><InviteCard /></div>
    </motion.section>,
  )

  if (!group) return shell(
    <section className="bg-white rounded-2xl p-6 border border-gray-100 text-center">
      <p className="text-gray-700 mb-4">Your cart has nothing from this level yet.</p>
      <Link to={`/store/uh/${subject}/${track}`} className="btn-primary">Browse modules</Link>
    </section>,
  )

  return shell(
    <form onSubmit={submit} noValidate className="space-y-5">
      <Card title="1. Your modules">
        {!quote && <p className="text-gray-500">Loading your price…</p>}
        {quote?.error && (
          <div role="alert" className="text-sm text-red-700 space-y-2"><p>{quote.error}</p>
            <button type="button" onClick={getQuote} className="font-semibold underline">Try again</button></div>
        )}
        {quote?.lines && (<>
          <ul className="divide-y divide-gray-100">
            {quote.lines.map((l, i) => (
              <li key={i} className="py-2.5 flex justify-between gap-4">
                <span><span className="font-medium text-gray-900">{l.title}</span><span className="block text-sm text-gray-500">{l.pick}</span></span>
                <Price {...l} />
              </li>
            ))}
          </ul>
          <div className="flex justify-between items-baseline border-t border-gray-200 pt-3">
            <span className="text-gray-600">Total to pay</span><motion.span key={quote.total} initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 16 }}><Price price={quote.total} full={quote.full} className="text-2xl font-bold text-gray-900" /></motion.span>
          </div>
          <SuggestAdd group={group} />
          {(quote.codes || code) && (
          <div>
            <label htmlFor="promo" className="block text-sm font-semibold text-gray-800 mb-1.5">Promo or friend's code</label>
            <div className="flex gap-2">
              <input id="promo" className={`${input} uppercase`} value={typed} maxLength={20} autoComplete="off" autoCapitalize="characters" placeholder="Optional"
                onChange={e => setTyped(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); applyCode() } }} />
              <button type="button" onClick={quote.code?.ok && typed === code ? () => { setTyped(''); setCode(''); saveCode('') } : applyCode}
                className="rounded-xl border-2 border-primary text-primary font-semibold px-4 text-sm">{quote.code?.ok && typed === code ? 'Remove' : 'Apply'}</button>
            </div>
            {quote.code && typed === code && (
              <p role="status" className={`text-sm mt-1.5 ${quote.code.ok ? 'text-emerald-700' : 'text-red-700'}`}>
                {!quote.code.ok ? quote.code.message : quote.code.used ? 'Code applied.' : 'Code added. Your price stays the same, because a bigger discount or a bundle price is already on it.'}
              </p>
            )}
          </div>
          )}
        </>)}
      </Card>

      <Card title="2. Your details">
        <div className="rounded-xl bg-primary-pale px-4 py-3 text-sm text-gray-700">
          <p className="font-semibold text-gray-900">{user.name}</p>
          <p className="break-all">{user.email}</p>
          <p className="text-gray-600 mt-1">Your Google Drive folders open with this email.</p>
        </div>
        <Labelled label="WhatsApp number">
          <input className={input} type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={e => setPhone(e.target.value)} />
        </Labelled>
      </Card>

      <Card title="3. Pay">
        <div role="radiogroup" aria-label="Payment method used" className="grid grid-cols-2 gap-3">
          {PAYMENT_METHODS.map(m => (
            <button key={m} type="button" role="radio" aria-checked={method === m} onClick={() => setMethod(m)}
              className={`rounded-xl border-2 px-3 py-3 font-semibold text-sm ${method === m ? 'border-primary bg-primary-pale text-primary' : 'border-gray-200 text-gray-700'}`}>{m}</button>
          ))}
        </div>
        {method && !chosen?.number && pay && (
          <p className="text-sm text-gray-700">Message us on <a className="text-primary font-semibold" href={`https://wa.me/${WHATSAPP_NUMBER}`} target="_blank" rel="noopener noreferrer">WhatsApp</a> for the payment number.</p>
        )}
        {chosen?.number && quote?.lines && (
          <motion.div key={method} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="rounded-xl p-4 space-y-2" style={{ background: '#fff6df' }}>
            <p className="text-sm text-gray-800">Transfer exactly <strong>{egp(quote.total)}</strong> to</p>
            <div className="flex items-center justify-between gap-3">
              <span className="text-xl font-bold text-gray-900">{chosen.number}</span>
              <button type="button" onClick={() => copy(chosen.number)} className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-gray-200 px-3 py-2 text-sm font-semibold text-gray-800">
                <Copy className="w-4 h-4" /> {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            {chosen.shown_as && <p className="text-sm text-gray-700">The name appears as {chosen.shown_as}</p>}
            {chosen.link && <a href={chosen.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary"><ExternalLink className="w-4 h-4" /> Open InstaPay</a>}
          </motion.div>
        )}
        <Labelled label="Transfer phone number or account name" hint="The number or name you sent the money from.">
          <input className={input} value={from} onChange={e => setFrom(e.target.value)} maxLength={100} />
        </Labelled>
        <div>
          <span className="block text-sm font-semibold text-gray-800 mb-1.5">Payment receipt</span>
          <label className="flex items-center gap-4 rounded-xl border-2 border-dashed border-gray-300 p-4 cursor-pointer hover:border-blue-400 focus-within:border-blue-500">
            <input type="file" accept="image/*,application/pdf" onChange={pickFile} className="sr-only" aria-label="Upload payment receipt" />
            {preview ? <img src={preview} alt="Your receipt" className="w-14 h-14 rounded-lg object-cover flex-shrink-0" /> : <Upload className="w-6 h-6 text-primary flex-shrink-0" />}
            <span className="min-w-0"><span className="block font-semibold text-gray-900 truncate">{file ? file.name : 'Upload a screenshot or PDF'}</span>
              <span className="block text-sm text-gray-500">{file ? 'Tap to change it' : 'Up to 10 MB'}</span></span>
          </label>
        </div>
      </Card>

      <label className="flex gap-3 text-sm text-gray-700 px-1">
        <input type="checkbox" checked={agree} onChange={e => setAgree(e.target.checked)} className="w-5 h-5 mt-0.5 accent-blue-700 flex-shrink-0" />
        <span>I agree to the <a href="/terms" target="_blank" rel="noopener noreferrer" className="text-primary font-semibold">Terms</a> and the <a href="/refund-policy" target="_blank" rel="noopener noreferrer" className="text-primary font-semibold">Refund Policy</a>. All sales are final.</span>
      </label>

      {state.error && <p ref={errorRef} role="alert" className="rounded-xl bg-red-50 text-red-700 px-4 py-3 text-sm font-medium">{state.error}</p>}
      <button type="submit" disabled={state.status === 'sending' || !quote?.lines}
        className="w-full inline-flex items-center justify-center gap-2 rounded-xl py-4 text-base font-bold disabled:opacity-60" style={{ background: '#f0a500', color: '#0a1628' }}>
        {state.status === 'sending' ? <><Loader2 className="w-5 h-5 animate-spin" /> Sending your booking…</> : 'Send booking'}
      </button>
    </form>,
  )
}
