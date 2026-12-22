import { useEffect, useState } from 'react'
import { MessageCircle, Trash2 } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { UH_SUBJECTS } from '../../data/constants'
import { Panel } from './ui'

const levelLabel = (subject, level) => {
  const s = UH_SUBJECTS.find(x => x.id === subject)
  return `${s?.label || subject} · ${s?.tracks.find(x => x.id === level)?.label || level}`
}
const ago = (iso) => {
  const h = Math.floor((Date.now() - new Date(iso)) / 3600000)
  return h < 24 ? `${h} hour${h === 1 ? '' : 's'} ago` : `${Math.floor(h / 24)} day${h < 48 ? '' : 's'} ago`
}
// 01012345678 → 201012345678, and +4477… → 4477…
export const waNumber = (n) => { const d = String(n || '').replace(/\D/g, ''); return /^01\d{9}$/.test(d) ? `2${d}` : d }

export function followUp(r) {
  const first = String(r.student_name || '').trim().split(/\s+/)[0]
  const picks = r.items.map(i => `- ${i.module} (${i.pick})`).join('\n')
  return `أهلاً${first ? ` ${first}` : ''}، معاك فريق Nexus 101.\nشفنا إنك اخترت على الموقع:\n${picks}\nبس الحجز لسه ما اتبعتش. لو عندك سؤال أو محتاج مساعدة في الدفع، ابعتلنا هنا.\nتقدر تكمل حجزك من هنا: https://nexus101.vercel.app/book/${r.subject}/${r.study_level}\nكل لينكاتنا: https://linktr.ee/mathphys_101course`
}

/* Students who filled a cart and sent no booking. The button opens WhatsApp
   with a message ready; nothing is sent until the admin presses send there. */
export default function UnfinishedPanel() {
  const [rows, setRows] = useState(null)
  const [error, setError] = useState('')
  async function load() {
    const { data, error } = await supabase.rpc('unfinished_carts')
    setError(error?.message || '')
    setRows(data || [])
  }
  useEffect(() => { load() }, [])
  async function mark(r, remove) {
    if (remove && !window.confirm(`Take ${r.student_name || 'this student'} off this list? They come back if they change their cart.`)) return
    const { error } = await supabase.rpc('mark_cart', { p_user: r.user_id, p_subject: r.subject, p_level: r.study_level, p_remove: remove })
    if (error) setError(error.message)
    load()
  }
  return (
    <Panel title={`Unfinished bookings${rows?.length ? ` (${rows.length})` : ''}`} subtitle="Students who left something in the cart for an hour or more without booking. One polite message is enough.">
      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}
      {!rows ? <p className="text-sm text-gray-400">Loading…</p> : !rows.length ? <p className="text-sm text-gray-500">No unfinished bookings right now.</p> : (
        <ul className="divide-y divide-gray-100">
          {rows.map(r => {
            const n = waNumber(r.whatsapp)
            return (
              <li key={`${r.user_id}${r.subject}${r.study_level}`} className="py-4 flex flex-wrap items-start gap-4">
                <div className="flex-1 min-w-[220px]">
                  <p className="font-semibold text-gray-900">{r.student_name || r.student_email}</p>
                  <p className="text-xs text-gray-500">{levelLabel(r.subject, r.study_level)} · {ago(r.updated_at)}{r.opened_form ? ' · opened the booking page' : ''}</p>
                  {r.items.map((i, k) => <p key={k} className="text-sm text-gray-700 mt-1">{i.module}: {i.pick}</p>)}
                </div>
                <p className="font-semibold text-gray-900 whitespace-nowrap">{Number(r.total_egp).toLocaleString('en')} EGP</p>
                <div className="flex items-center gap-2">
                  {n ? (
                    <a href={`https://wa.me/${n}?text=${encodeURIComponent(followUp(r))}`} target="_blank" rel="noopener noreferrer" onClick={() => mark(r, false)}
                      className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold text-white" style={{ background: '#128c4b' }}>
                      <MessageCircle className="w-4 h-4" /> WhatsApp
                    </a>
                  ) : <span className="text-xs text-gray-500">No WhatsApp number</span>}
                  <button type="button" onClick={() => mark(r, true)} className="p-2 rounded-lg hover:bg-red-50" aria-label={`Take ${r.student_name || 'student'} off the list`}><Trash2 className="w-4 h-4 text-gray-400" /></button>
                </div>
                {r.contacted_at && <p className="basis-full text-xs text-emerald-700">Messaged {ago(r.contacted_at)}</p>}
              </li>
            )
          })}
        </ul>
      )}
    </Panel>
  )
}
