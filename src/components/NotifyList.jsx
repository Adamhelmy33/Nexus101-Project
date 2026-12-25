import { useEffect, useState } from 'react'
import { Bell, BellRing } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'

/* The modules of one level that are not out yet. A tap puts the student on the
   list, and they get one email when the module goes live. */
export default function NotifyList({ subject, level, title = 'Coming to the store' }) {
  const { user } = useAuth()
  const [rows, setRows] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let alive = true
    supabase.rpc('upcoming_modules', { p_subject: subject, p_level: level })
      .then(({ data, error }) => { if (alive) setRows(error ? [] : data || []) }, () => { if (alive) setRows([]) })
    return () => { alive = false }
  }, [subject, level])
  if (!rows?.length) return null

  const flip = async (row) => {
    const on = !row.waiting
    const paint = (v) => setRows(rs => rs.map(r => (r.course_id === row.course_id ? { ...r, waiting: v } : r)))
    paint(on); setError('')
    const { error } = await supabase.rpc('set_interest', { p_subject: subject, p_level: level, p_course: row.course_id, p_on: on })
    if (error) { paint(!on); setError('That did not save. Check your connection and try again.') }
  }

  return (
    <section className="bg-white rounded-2xl p-5 sm:p-6 border border-gray-100 shadow-sm text-left">
      <h2 className="text-xl font-bold text-gray-900 mb-1" style={{ fontFamily: 'Playfair Display, serif' }}>{title}</h2>
      <p className="text-gray-600 mb-4">Pick what you want and we email <strong className="break-words">{user?.email}</strong> once, the day it is out.</p>
      <ul className="grid sm:grid-cols-2 gap-2.5">
        {rows.map(r => (
          <li key={r.course_id || 'any'}>
            <button type="button" aria-pressed={r.waiting} onClick={() => flip(r)}
              className={`w-full min-h-[56px] flex items-center gap-3 rounded-xl px-4 py-3 text-left transition-all active:scale-[0.98] ${r.waiting ? 'text-white' : 'bg-primary-pale text-gray-900 hover:bg-blue-100'}`}
              style={r.waiting ? { background: '#0047AB' } : undefined}>
              {r.waiting ? <BellRing className="w-5 h-5 flex-shrink-0" style={{ color: '#ffd36b' }} /> : <Bell className="w-5 h-5 flex-shrink-0 text-primary" />}
              <span className="flex-1 font-medium leading-snug">{r.title || 'Anything new for my year'}</span>
              <span className={`text-sm font-semibold whitespace-nowrap ${r.waiting ? 'text-white/85' : 'text-primary'}`}>{r.waiting ? 'On your list' : 'Tell me'}</span>
            </button>
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
    </section>
  )
}
