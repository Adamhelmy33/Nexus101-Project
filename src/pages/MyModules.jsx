import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, FolderOpen, PlayCircle, MessageCircle, Mail } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { UH_SUBJECTS, WHATSAPP_NUMBER } from '../data/constants'
import { isRealLink } from '../data/levelAnnouncements'
import { audienceOf, forStudent, loadNews } from '../lib/news'
import InviteCard from '../components/InviteCard'
import MajorScene from '../components/MajorScene'
import NotifyList from '../components/NotifyList'
import { NewsLink } from '../components/NewsCarousel'

const driveUrl = (r) => r.is_file
  ? `https://drive.google.com/file/d/${r.drive_id}/view`
  : `https://drive.google.com/drive/folders/${r.drive_id}`

/* Same rule as nexus_email_key() in the database. */
const emailKey = (e = '') => {
  const [name, host] = e.trim().toLowerCase().split('@')
  return /^(gmail|googlemail)\.com$/.test(host || '') ? `${name.split('+')[0].replaceAll('.', '')}@gmail.com` : e.trim().toLowerCase()
}

/* News and free revisions for this student's own major and year. */
function useNewForMe(user) {
  const [items, setItems] = useState([])
  useEffect(() => {
    let alive = true
    const { majorSubject: subject, majorLevel: level } = user
    Promise.all([
      loadNews(),
      subject && level
        ? supabase.from('level_free_revisions').select('id, title, href').eq('subject', subject).eq('study_level', level).eq('published', true).order('position').then(r => r.data || [], () => [])
        : [],
    ]).then(([news, free]) => {
      if (!alive) return
      const here = `/store/uh/${subject}/${level}`
      const mine = forStudent(news, user).filter(n => !n.fallback && (!n.subject || (n.subject === subject && (!n.study_level || n.study_level === level)))
        // The free videos themselves are listed right below, so news that only leads to them is left out.
        && !(free.length && n.href === here))
      setItems([
        ...mine,
        ...free.filter(r => isRealLink(r.href)).map(r => ({ id: r.id, fallback: true, href: r.href, title: r.title.split('|')[0].trim(), body: 'Free revision', button_label: 'Watch' })),
      ])
    })
    return () => { alive = false }
  }, [user])
  return items
}

/* The student's own page: what is new for them, their modules, and what is coming.
   The folders this student was given in Google Drive (table student_access,
   filled by Make.com when a payment is verified). Drive itself checks the
   Google account, so the page repeats which email to open the folders with. */
export default function MyModules() {
  const { user } = useAuth()
  const [modules, setModules] = useState([])
  const [contacts, setContacts] = useState([])
  const [waiting, setWaiting] = useState([])
  const [state, setState] = useState('loading')   // loading | ready | error
  const fresh = useNewForMe(user)
  const head = useRef(null)
  const subject = UH_SUBJECTS.find(s => s.id === user?.majorSubject)
  const track = subject?.tracks.find(t => t.id === user?.majorLevel)
  const first = (user?.name || '').trim().split(/\s+/)[0]

  const load = useCallback(async () => {
    setState('loading')
    // Filtered by email too: admins may read every row, but this page is theirs only.
    const [access, people, bookings] = await Promise.all([
      supabase.from('student_access').select('module, item, drive_id, is_file, granted_at')
        .eq('email_key', emailKey(user?.email)).order('granted_at', { ascending: false }),
      supabase.from('module_contacts').select('module, name, whatsapp'),
      supabase.from('bookings').select('id, status, lines, total_egp').eq('user_id', user.id).neq('status', 'verified').order('created_at', { ascending: false }),
    ])
    if (access.error) { setState('error'); return }
    const map = new Map()
    access.data.forEach(r => map.set(r.module, [...(map.get(r.module) || []), r]))
    setModules([...map].map(([name, items]) => ({ name, items })))
    setContacts(people.data || [])
    setWaiting(bookings.data || [])
    setState('ready')
  }, [user?.email, user?.id])
  useEffect(() => { load() }, [load])

  const support = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(`Hi Nexus 101, I paid but I can't see my module. My account email is ${user?.email}`)}`

  return (
    <div className="min-h-screen" style={{ background: '#f8faff' }}>
      <div ref={head} className="relative overflow-hidden pt-32 pb-14" style={{ background: 'linear-gradient(160deg, #0a1628, #0d2552)' }}>
        <MajorScene major={subject?.id || 'engineering'} tapOn={head} />
        <div className="absolute inset-0 pointer-events-none" style={{ background: 'linear-gradient(90deg, rgba(10,22,40,0.88) 25%, rgba(10,22,40,0.25))' }} />
        <div className="relative max-w-3xl mx-auto px-4">
          <h1 className="text-4xl sm:text-5xl font-bold text-white" style={{ fontFamily: 'Playfair Display, serif' }}>{first ? `Hi ${first}` : 'My modules'}</h1>
          <p className="text-white/85 mt-3 text-lg">{track ? `${subject.label}, ${track.label}. ` : ''}Your modules and what's new, in one place.</p>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 py-8 space-y-5">
        {fresh.length > 0 && (
          <section className="bg-white rounded-2xl p-5 sm:p-6 border border-gray-100 shadow-sm">
            <h2 className="text-xl font-bold text-gray-900 mb-3" style={{ fontFamily: 'Playfair Display, serif' }}>New for you</h2>
            <ul className="space-y-2">
              {fresh.map(n => (
                <li key={n.id}>
                  <NewsLink item={n} className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 rounded-xl px-4 py-3 transition-colors hover:brightness-95" style={{ background: '#fff6df' }}>
                    <span className="flex-1 min-w-0">
                      <span className="block font-semibold text-gray-900 leading-snug">{n.title}</span>
                      <span className="block text-sm text-gray-700 mt-0.5">{n.body || audienceOf(n)}</span>
                    </span>
                    <span className="text-sm font-semibold inline-flex items-center gap-1 whitespace-nowrap" style={{ color: '#7a4f00' }}>{n.button_label} <ArrowRight className="w-4 h-4" aria-hidden="true" /></span>
                  </NewsLink>
                </li>
              ))}
            </ul>
          </section>
        )}

        {state === 'loading' && <p className="text-gray-500 py-10 text-center">Loading your modules…</p>}

        {state === 'error' && (
          <div className="bg-white rounded-2xl p-6 text-center border border-gray-100">
            <p className="text-gray-700 mb-4">We couldn't load your modules. Check your connection and try again.</p>
            <button type="button" onClick={load} className="btn-primary">Try again</button>
          </div>
        )}

        {state === 'ready' && waiting.map(b => (
          <section key={b.id} className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
            <p className="font-semibold" style={{ color: b.status === 'problem' ? '#b91c1c' : '#92400e' }}>
              {b.status === 'problem' ? 'We need to check your payment with you. Message us on WhatsApp.' : 'Booking received. We are checking your payment.'}
            </p>
            <ul className="mt-2 text-sm text-gray-700">{b.lines.map((l, i) => <li key={i}>{l.title}: {l.pick}</li>)}</ul>
            <p className="mt-1 text-sm text-gray-500">{Number(b.total_egp).toLocaleString('en')} EGP</p>
          </section>
        ))}

        {state === 'ready' && modules.length > 0 && (
          <div className="flex gap-3 rounded-2xl p-4 text-sm" style={{ background: '#fff6df', color: '#5c4100' }}>
            <Mail className="w-5 h-5 flex-shrink-0 mt-0.5" />
            <p>Open the folders with <strong className="break-all">{user?.email}</strong>. If Google Drive says "You need access", switch to this account in Drive.</p>
          </div>
        )}

        {state === 'ready' && modules.map(m => (
          <section key={m.name} className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
            <h2 className="text-xl font-bold text-gray-900 mb-3">{m.name}</h2>
            <ul className="space-y-2">
              {m.items.map(r => (
                <li key={r.item}>
                  <a href={driveUrl(r)} target="_blank" rel="noopener noreferrer"
                    className="flex items-center gap-3 rounded-xl px-4 py-3 bg-primary-pale hover:bg-blue-100 transition-colors">
                    {r.is_file ? <PlayCircle className="w-5 h-5 text-primary flex-shrink-0" /> : <FolderOpen className="w-5 h-5 text-primary flex-shrink-0" />}
                    <span className="flex-1 font-medium text-gray-900">{r.item}</span>
                    <span className="text-sm font-semibold text-primary">Open</span>
                  </a>
                </li>
              ))}
            </ul>
            {contacts.filter(c => c.module === m.name).map(c => (
              <a key={c.whatsapp} href={`https://wa.me/${c.whatsapp}`} target="_blank" rel="noopener noreferrer"
                className="mt-3 flex items-center gap-2 text-sm font-medium" style={{ color: '#128C7E' }}>
                <MessageCircle className="w-4 h-4" /> Ask {c.name} on WhatsApp
              </a>
            ))}
          </section>
        ))}

        {state === 'ready' && modules.length === 0 && waiting.length === 0 && (
          <div className="bg-white rounded-2xl p-8 text-center border border-gray-100">
            <h2 className="text-xl font-bold text-gray-900 mb-2">No modules yet</h2>
            <p className="text-gray-600 mb-5">Your modules appear here once we verify your payment. They are linked to the email you booked with, and this account is <strong className="break-all">{user?.email}</strong>.</p>
            <Link to="/store" className="btn-primary">Browse modules</Link>
          </div>
        )}

        {track && <NotifyList subject={subject.id} level={track.id} title="Tell me when it's out" />}

        {state === 'ready' && <InviteCard />}

        {state === 'ready' && (
          <p className="text-center text-sm text-gray-500">
            Paid and something is missing? <a href={support} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary">Message us on WhatsApp</a>
          </p>
        )}
      </div>
    </div>
  )
}
