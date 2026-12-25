import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { UH_SUBJECTS } from '../../data/constants'
import { Panel, Toggle } from './ui'

const levelLabel = (subject, level) => {
  const s = UH_SUBJECTS.find(x => x.id === subject)
  return `${s?.label || subject} · ${s?.tracks.find(x => x.id === level)?.label || level}`
}

/* How many students want each module, and the switches for the emails. */
export default function WaitingPanel() {
  const [rows, setRows] = useState(null)
  const [set, setSet] = useState(null)
  const [log, setLog] = useState([])
  const [error, setError] = useState('')
  const load = useCallback(async () => {
    const [a, b, c] = await Promise.all([
      supabase.rpc('interest_counts'),
      supabase.from('email_settings').select('notify_on, reminders_on').maybeSingle(),
      supabase.from('email_log').select('id, kind, status, error, created_at').order('created_at', { ascending: false }).limit(200),
    ])
    setError((a.error || b.error || c.error)?.message || '')
    setRows(a.data || []); setSet(b.data || null); setLog(c.data || [])
  }, [])
  useEffect(() => { load() }, [load])
  const flip = async (k, v) => {
    const { error } = await supabase.from('email_settings').update({ [k]: v }).eq('only_row', true)
    if (error) setError(error.message)
    load()
  }
  const most = Math.max(1, ...(rows || []).map(r => r.waiting))
  const count = (kind, status) => log.filter(l => l.kind === kind && l.status === status).length
  const failed = log.find(l => l.status === 'failed')
  return (
    <Panel title="Waiting for a module" subtitle="Students who asked to be told when it is out. They get one email, 30 minutes after you publish it.">
      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}
      {!rows ? <p className="text-sm text-gray-400">Loading…</p> : !rows.length ? <p className="text-sm text-gray-500">Nobody is waiting yet.</p> : (
        <ul className="space-y-3">
          {rows.map(r => (
            <li key={`${r.subject}${r.study_level}${r.course_id}`}>
              <div className="flex items-baseline justify-between gap-4 text-sm">
                <span className="text-gray-900 font-medium">{r.title || 'Anything new'} <span className="text-gray-500 font-normal">{levelLabel(r.subject, r.study_level)}</span></span>
                <span className="font-semibold whitespace-nowrap">{r.waiting} waiting{r.emailed > 0 ? `, ${r.emailed} emailed` : ''}</span>
              </div>
              <div className="h-2 mt-1.5 rounded-full bg-gray-100"><div className="h-2 rounded-full" style={{ width: `${r.waiting / most * 100}%`, background: '#0047AB' }} /></div>
            </li>
          ))}
        </ul>
      )}
      {set && (
        <div className="mt-6 pt-5 border-t border-gray-100 grid gap-3">
          <Toggle checked={set.notify_on} onChange={v => flip('notify_on', v)} label="Email students when a module they asked for is out" />
          <Toggle checked={set.reminders_on} onChange={v => flip('reminders_on', v)} label="Remind a student once, a day after they left a booking unfinished" />
          <p className="text-sm text-gray-500">Latest emails: {count('release', 'sent')} about new modules, {count('announce', 'sent')} announcements{count('announce', 'queued') ? ` (${count('announce', 'queued')} still to go)` : ''}, {count('reminder', 'sent')} reminders{failed ? `, ${log.filter(l => l.status === 'failed').length} failed (${failed.error || 'no reason given'})` : ''}.</p>
        </div>
      )}
    </Panel>
  )
}
