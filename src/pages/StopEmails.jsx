import { useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { PageScene } from '../components/PageScene'

/* Opened from the last line of our emails. A button, because mail scanners open links by themselves. */
export default function StopEmails() {
  const token = useSearchParams()[0].get('t') || ''
  const page = useRef(null)
  const [state, setState] = useState('ask')   // ask | busy | done | bad
  const stop = async () => {
    setState('busy')
    const { data, error } = await supabase.rpc('stop_emails', { p_token: token })
    setState(!error && data ? 'done' : 'bad')
  }
  return (
    <div ref={page} className="relative overflow-hidden min-h-[80vh] flex items-center justify-center px-4 pt-28 pb-16" style={{ background: '#0a1628' }}>
      <PageScene tapOn={page} shade="rgba(10,22,40,0.4)" />
      <div data-still className="relative bg-white rounded-2xl p-8 max-w-md w-full text-center border border-gray-100 shadow-sm">
        <h1 className="text-2xl font-bold text-gray-900 mb-3" style={{ fontFamily: 'Playfair Display, serif' }}>{state === 'done' ? 'Done' : 'Stop our emails?'}</h1>
        {state === 'done' ? <p className="text-gray-600 mb-6">You will not get booking reminders or new module emails. Codes for your account still arrive when you ask for one.</p>
          : state === 'bad' ? <p role="alert" className="text-red-700 mb-6">This link did not work. Reply to the email and we will stop them for you.</p>
            : <p className="text-gray-600 mb-6">This stops booking reminders and new module emails.</p>}
        {state === 'done' || state === 'bad' ? <Link to="/" className="btn-primary">Go to the home page</Link>
          : <button type="button" onClick={stop} disabled={state === 'busy'} className="btn-primary disabled:opacity-60">{state === 'busy' ? 'Stopping…' : 'Stop emails'}</button>}
      </div>
    </div>
  )
}
