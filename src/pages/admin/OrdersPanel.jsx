import { useEffect, useMemo, useState } from 'react'
import { Download, Trash2 } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { UH_SUBJECTS } from '../../data/constants'
import { buildXlsx, downloadBlob } from '../../lib/xlsx'
import { Panel, inputCls } from './ui'

const levelLabel = (subject, level) => {
  const s = UH_SUBJECTS.find(x => x.id === subject)
  const t = s?.tracks.find(x => x.id === level)
  return s && t ? `${s.label} · ${t.label}` : `${subject} · ${level}`
}
const when = (iso) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const picksText = (items) => (items || []).map(i => `${i.module} (${i.pick})`).join(', ')

/* Every cart checkout: who pressed Checkout, what was in the cart and the total.
   A checkout only means the student opened the order form, so "Paid" is for the
   owner to tick once the form and the payment have arrived. */
export default function OrdersPanel() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [level, setLevel] = useState('all')
  const [show, setShow] = useState('all')

  async function load() {
    setLoading(true)
    const { data, error } = await supabase
      .from('cart_orders')
      .select('id, created_at, student_name, student_email, whatsapp, subject, study_level, items, total_egp, paid')
      .order('created_at', { ascending: false })
      .limit(1000)
    if (error) setError(error.message)
    else { setRows(data || []); setError('') }
    setLoading(false)
  }
  useEffect(() => { load() }, [])

  const levels = useMemo(() => [...new Set(rows.map(r => `${r.subject}/${r.study_level}`))], [rows])
  const shown = rows.filter(r =>
    (level === 'all' || `${r.subject}/${r.study_level}` === level) &&
    (show === 'all' || (show === 'paid' ? r.paid : !r.paid)))
  const total = shown.reduce((s, r) => s + Number(r.total_egp || 0), 0)

  async function setPaid(row, paid) {
    setRows(rs => rs.map(r => (r.id === row.id ? { ...r, paid } : r)))
    const { error } = await supabase.from('cart_orders').update({ paid }).eq('id', row.id)
    if (error) { setError(error.message); load() }
  }

  async function remove(row) {
    if (!window.confirm(`Delete the checkout by ${row.student_name || row.student_email || 'this student'}? This can't be undone.`)) return
    const { error } = await supabase.from('cart_orders').delete().eq('id', row.id)
    if (error) setError(error.message)
    else setRows(rs => rs.filter(r => r.id !== row.id))
  }

  function download() {
    const out = [['Date', 'Name', 'Email', 'WhatsApp', 'Level', 'Picks', 'Total (EGP)', 'Paid']]
    shown.forEach(r => out.push([
      new Date(r.created_at).toISOString().replace('T', ' ').slice(0, 16),
      r.student_name || '', r.student_email || '', r.whatsapp || '',
      levelLabel(r.subject, r.study_level), picksText(r.items), Number(r.total_egp || 0), r.paid ? 'Yes' : 'No',
    ]))
    downloadBlob(buildXlsx(out, 'Orders'), `nexus101-orders-${new Date().toISOString().slice(0, 10)}.xlsx`)
  }

  return (
    <Panel
      title="Orders"
      subtitle="Every time a student presses Checkout in the cart. It means they opened the order form; tick Paid once their form and payment arrive."
      actions={
        <button type="button" onClick={download} disabled={!shown.length}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
          style={{ background: '#107c41' }}>
          <Download className="w-4 h-4" /> Download Excel
        </button>
      }
    >
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <select value={level} onChange={e => setLevel(e.target.value)} className={`${inputCls} w-auto`}>
          <option value="all">All levels</option>
          {levels.map(l => { const [s, t] = l.split('/'); return <option key={l} value={l}>{levelLabel(s, t)}</option> })}
        </select>
        <select value={show} onChange={e => setShow(e.target.value)} className={`${inputCls} w-auto`}>
          <option value="all">Paid and not paid</option>
          <option value="unpaid">Not paid yet</option>
          <option value="paid">Paid</option>
        </select>
        <p className="text-sm text-gray-500 ml-auto">
          {shown.length} checkout{shown.length === 1 ? '' : 's'} · {total.toLocaleString()} EGP
        </p>
      </div>

      {error && <p className="text-sm text-red-600 mb-3">{error}</p>}
      {loading ? (
        <p className="text-sm text-gray-400">Loading checkouts…</p>
      ) : !shown.length ? (
        <p className="text-sm text-gray-500">No checkouts yet. They appear here as soon as a student presses Checkout.</p>
      ) : (
        <div className="overflow-x-auto -mx-2">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-gray-400">
                <th className="px-2 py-2">Date</th>
                <th className="px-2 py-2">Student</th>
                <th className="px-2 py-2">Level</th>
                <th className="px-2 py-2">Picks</th>
                <th className="px-2 py-2 text-right">Total</th>
                <th className="px-2 py-2">Paid</th>
                <th className="px-2 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {shown.map(r => (
                <tr key={r.id} className={r.paid ? 'bg-emerald-50/40' : ''}>
                  <td className="px-2 py-3 whitespace-nowrap text-gray-500">{when(r.created_at)}</td>
                  <td className="px-2 py-3">
                    <p className="font-medium text-gray-900">{r.student_name || '—'}</p>
                    <p className="text-xs text-gray-400">{r.student_email}{r.whatsapp ? ` · ${r.whatsapp}` : ''}</p>
                  </td>
                  <td className="px-2 py-3 whitespace-nowrap">{levelLabel(r.subject, r.study_level)}</td>
                  <td className="px-2 py-3 text-gray-600 min-w-[220px]">{picksText(r.items)}</td>
                  <td className="px-2 py-3 text-right font-semibold whitespace-nowrap">{Number(r.total_egp || 0).toLocaleString()} EGP</td>
                  <td className="px-2 py-3">
                    <input type="checkbox" checked={!!r.paid} onChange={e => setPaid(r, e.target.checked)}
                      className="w-4 h-4 accent-emerald-600" aria-label="Paid" />
                  </td>
                  <td className="px-2 py-3">
                    <button type="button" onClick={() => remove(r)} className="p-1.5 rounded-lg hover:bg-red-50" aria-label="Delete checkout">
                      <Trash2 className="w-4 h-4 text-gray-400" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  )
}
