import { useEffect, useState } from 'react'
import { Copy, Gift, MessageCircle } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { inviteLink } from '../lib/referral'

/* The student's own friend code and how close the next reward is. Shows
   nothing while friend codes are switched off in the admin page. */
export default function InviteCard() {
  const [r, setR] = useState(null)
  const [copied, setCopied] = useState(false)
  useEffect(() => { supabase.rpc('my_referral').then(({ data }) => setR(data?.[0] || null), () => {}) }, [])
  if (!r?.code) return null

  const link = inviteLink(r.code)
  const round = r.friends % r.step2_friends
  const [need, percent] = round < r.step1_friends ? [r.step1_friends, r.step1_percent] : [r.step2_friends, r.step2_percent]
  const text = `Book your revision with Nexus 101 and get ${r.friend_percent}% off your first booking with my code ${r.code}: ${link}`
  async function copy() {
    try { await navigator.clipboard.writeText(r.code); setCopied(true); setTimeout(() => setCopied(false), 2500) } catch { /* they can type it */ }
  }
  return (
    <section className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
      <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2"><Gift className="w-5 h-5 text-primary" /> Invite your friends</h2>
      <p className="text-gray-600 mt-1">Your friend gets {r.friend_percent}% off their first booking. You get {r.step1_percent}% off a module after {r.step1_friends} friends, and {r.step2_percent}% off after {r.step2_friends}.</p>
      <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-primary-pale px-4 py-3">
        <span className="text-xl font-bold tracking-wide text-gray-900">{r.code}</span>
        <button type="button" onClick={copy} className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-gray-200 px-3 py-2 text-sm font-semibold text-gray-800"><Copy className="w-4 h-4" /> {copied ? 'Copied' : 'Copy'}</button>
      </div>
      <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer"
        className="mt-3 w-full inline-flex items-center justify-center gap-2 rounded-xl py-3 font-semibold text-white" style={{ background: '#128C7E' }}>
        <MessageCircle className="w-5 h-5" /> Share on WhatsApp
      </a>
      <div className="mt-4">
        <div className="flex gap-1.5" role="img" aria-label={`${round} of ${r.step2_friends} friends`}>
          {Array.from({ length: r.step2_friends }, (_, i) => <span key={i} className="h-2 flex-1 rounded-full" style={{ background: i < round ? '#0047AB' : '#e2e8f0' }} />)}
        </div>
        <p className="text-sm text-gray-700 mt-2">{need - round} more {need - round === 1 ? 'friend' : 'friends'} for {percent}% off{r.waiting > 0 ? `. ${r.waiting} waiting for payment check` : ''}.</p>
      </div>
      <p className="text-xs text-gray-500 mt-3">A friend counts once their first payment is confirmed. Each reward is for one module, up to {Number(r.max_off).toLocaleString('en')} EGP off, not bundles, and can't be added to another discount.</p>
    </section>
  )
}
