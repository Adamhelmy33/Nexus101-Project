import { useEffect, useState } from 'react'
import { FileText, RefreshCw } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { callBooking } from '../../lib/booking'
import { UH_SUBJECTS } from '../../data/constants'
import DiscountsPanel from './DiscountsPanel'
import CodesPanel from './CodesPanel'
import UnfinishedPanel from './UnfinishedPanel'
import WaitingPanel from './WaitingPanel'
import { Field, Panel, SaveButton, inputCls, isHttps, useSave } from './ui'

const levelLabel = (subject, level) => {
  const s = UH_SUBJECTS.find(x => x.id === subject)
  return `${s?.label || subject} · ${s?.tracks.find(x => x.id === level)?.label || level}`
}
const when = (iso) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const STATUS = {
  pending: ['Waiting for you', 'bg-amber-100 text-amber-800'],
  verified: ['Verified', 'bg-emerald-100 text-emerald-800'],
  problem: ['Problem', 'bg-red-100 text-red-800'],
}

/* Bookings sent from the website, newest first. Payments are confirmed in the
   Season Master sheet, because Make.com watches that sheet; the status here
   turns to Verified by itself once Drive access is given. */
export default function BookingsPanel() {
  const [rows, setRows] = useState(null)
  const [show, setShow] = useState('pending')
  const [error, setError] = useState('')

  async function load() {
    const { data, error } = await supabase.from('bookings')
      .select('id, created_at, student_name, student_email, whatsapp, subject, study_level, lines, code, full_egp, total_egp, payment_method, transfer_from, receipt_path, status, sheet_status, sheet_error')
      .order('created_at', { ascending: false }).limit(500)
    setError(error?.message || '')
    setRows(data || [])
  }
  useEffect(() => { load() }, [])

  async function openReceipt(path) {
    const win = window.open('', '_blank')
    const { data, error } = await supabase.storage.from('receipts').createSignedUrl(path, 600)
    if (error || !win) { win?.close(); return setError('Could not open the receipt.') }
    win.location.href = data.signedUrl
  }
  async function resend(id) {
    const { data, error } = await callBooking({ id, resend: true })
    setError(error || !data?.ok ? 'Not written to the sheet. Check the booking scenario in Make, then try again.' : '')
    load()
  }
  async function setStatus(id, status) {
    const { error } = await supabase.from('bookings').update({ status }).eq('id', id)
    if (error) setError(error.message)
    load()
  }

  // A booking still "sending" after two minutes never got an answer from Make.
  const stuck = (r) => r.sheet_status === 'sending' && Date.now() - new Date(r.created_at) > 120000
  const shown = (rows || []).filter(r => show === 'all' || r.status === show)
  const unsent = (rows || []).filter(r => r.sheet_status === 'failed' || stuck(r)).length

  return (
    <div className="space-y-6">
      <Panel title="Bookings" subtitle="Check the receipt here, then type Verified on the student's row in Season Master."
        actions={<button type="button" onClick={load} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold border border-gray-200 text-gray-700"><RefreshCw className="w-4 h-4" /> Refresh</button>}>
        {unsent > 0 && <p className="mb-4 rounded-xl bg-red-50 text-red-700 px-4 py-3 text-sm font-medium">{unsent} booking{unsent === 1 ? ' is' : 's are'} not confirmed in Season Master. Look at the Sheet column.</p>}
        {error && <p className="mb-4 text-sm text-red-600">{error}</p>}
        <select value={show} onChange={e => setShow(e.target.value)} className={`${inputCls} w-auto mb-4`} aria-label="Show">
          <option value="pending">Waiting for you</option><option value="verified">Verified</option><option value="problem">Problem</option><option value="all">All</option>
        </select>
        {!rows ? <p className="text-sm text-gray-400">Loading bookings…</p> : !shown.length ? <p className="text-sm text-gray-500">Nothing here.</p> : (
          <div className="overflow-x-auto -mx-2">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs uppercase tracking-wide text-gray-400">
                {['Date', 'Student', 'Booked', 'Payment', 'Receipt', 'Sheet', 'Status'].map(h => <th key={h} className="px-2 py-2">{h}</th>)}
              </tr></thead>
              <tbody className="divide-y divide-gray-100">
                {shown.map(r => (
                  <tr key={r.id} className="align-top">
                    <td className="px-2 py-3 whitespace-nowrap text-gray-500">{when(r.created_at)}</td>
                    <td className="px-2 py-3"><p className="font-medium text-gray-900">{r.student_name}</p><p className="text-xs text-gray-500">{r.student_email}<br />{r.whatsapp}</p></td>
                    <td className="px-2 py-3 min-w-[200px]"><p className="text-xs text-gray-400">{levelLabel(r.subject, r.study_level)}</p>{r.lines.map((l, i) => <p key={i} className="text-gray-700">{l.title}: {l.pick}{l.price < l.full && <span className="block text-xs text-emerald-700">{l.reason}: {Number(l.price).toLocaleString('en')} instead of {Number(l.full).toLocaleString('en')}</span>}</p>)}{r.code && <p className="text-xs text-gray-500">Code {r.code}</p>}</td>
                    <td className="px-2 py-3 whitespace-nowrap"><p className="font-semibold text-gray-900">{Number(r.total_egp).toLocaleString('en')} EGP</p>{Number(r.total_egp) < Number(r.full_egp) && <p className="text-xs text-gray-500"><s>{Number(r.full_egp).toLocaleString('en')} EGP</s></p>}<p className="text-xs text-gray-500">{r.payment_method}<br />{r.transfer_from}</p></td>
                    <td className="px-2 py-3"><button type="button" onClick={() => openReceipt(r.receipt_path)} className="inline-flex items-center gap-1.5 font-semibold text-blue-700"><FileText className="w-4 h-4" /> Open</button></td>
                    <td className="px-2 py-3 whitespace-nowrap">
                      {r.sheet_status === 'written' ? <span className="text-emerald-700">Added</span>
                        : r.sheet_status === 'failed' ? <><p className="text-red-700" title={r.sheet_error || ''}>Not added</p><button type="button" onClick={() => resend(r.id)} className="text-xs font-semibold text-blue-700">Send again</button></>
                          : stuck(r) ? <><p className="text-amber-700">No answer</p><button type="button" onClick={() => resend(r.id)} className="text-xs font-semibold text-blue-700">Send again</button></>
                            : <span className="text-gray-500">Sending…</span>}
                    </td>
                    <td className="px-2 py-3">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${STATUS[r.status][1]}`}>{STATUS[r.status][0]}</span>
                      {r.status !== 'verified' && <button type="button" onClick={() => setStatus(r.id, r.status === 'problem' ? 'pending' : 'problem')} className="block mt-2 text-xs text-gray-500 underline">{r.status === 'problem' ? 'Move back to waiting' : 'Mark as a problem'}</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      <WaitingPanel />
      <UnfinishedPanel />
      <CodesPanel />
      <DiscountsPanel />
      <PaymentDetails />
    </div>
  )
}

function PaymentDetails() {
  const [rows, setRows] = useState([])
  useEffect(() => { supabase.from('payment_details').select('*').order('method', { ascending: false }).then(({ data }) => setRows(data || [])) }, [])
  return (
    <Panel title="Where students pay" subtitle="Shown to signed-in students on the booking page.">
      <div className="grid md:grid-cols-2 gap-6">{rows.map(r => <PaymentRow key={r.method} row={r} />)}</div>
    </Panel>
  )
}

function PaymentRow({ row }) {
  const [f, setF] = useState({ number: row.number, shown_as: row.shown_as, link: row.link || '' })
  const [state, run, fail] = useSave()
  const set = (k) => (e) => setF(x => ({ ...x, [k]: e.target.value }))
  const save = () => (f.link.trim() && !isHttps(f.link)
    ? fail('The link must start with https://')
    : run(() => supabase.from('payment_details').update({ number: f.number.trim(), shown_as: f.shown_as.trim(), link: f.link.trim() || null }).eq('method', row.method).select('method')))
  return (
    <div className="space-y-3">
      <p className="font-semibold text-gray-900">{row.method}</p>
      <Field label="Number"><input className={inputCls} value={f.number} onChange={set('number')} /></Field>
      <Field label="Name the student sees"><input className={inputCls} value={f.shown_as} onChange={set('shown_as')} /></Field>
      {row.method === 'InstaPay' && <Field label="Payment link"><input className={inputCls} value={f.link} onChange={set('link')} placeholder="https://" /></Field>}
      <SaveButton state={state} onClick={save} />
    </div>
  )
}
