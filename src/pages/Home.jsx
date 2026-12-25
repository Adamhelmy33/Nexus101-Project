import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  ArrowRight, ShoppingCart, Target, FileText, MessageCircle, Calculator,
  ChevronRight, Linkedin, Instagram, Cog, HeartPulse, FlaskConical,
} from 'lucide-react'
import Avatar from '../components/Avatar'
import WhatsAppTutorButton from '../components/WhatsAppTutorButton'
import { FOUNDERS, STATS, UH_SUBJECTS } from '../data/constants'
import MajorScene from '../components/MajorScene'
import StudentRoad from '../components/StudentRoad'
import CountUp from '../components/CountUp'
import NewsCarousel, { NewsBar } from '../components/NewsCarousel'
import PersonalNote from '../components/PersonalNote'
import { useAuth } from '../contexts/AuthContext'
import { useCatalog } from '../hooks/useCatalog'
import { forStudent, loadNews } from '../lib/news'
import { supabase } from '../lib/supabase'

/* A calmer home page: one message per section, one accent colour,
   plain white and soft blue backgrounds, and fewer boxes. */

const fade = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } },
}

function Reveal({ children, className = '' }) {
  return (
    <motion.div variants={fade} initial="hidden" whileInView="show" viewport={{ once: true, margin: '-60px' }} className={className}>
      {children}
    </motion.div>
  )
}

function SectionHead({ title, text }) {
  return (
    <Reveal className="max-w-2xl mb-10">
      <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 mb-3" style={{ fontFamily: 'Playfair Display, serif' }}>{title}</h2>
      {text && <p className="text-gray-500 text-base sm:text-lg leading-relaxed">{text}</p>}
    </Reveal>
  )
}

const SUBJECT_ICONS = { engineering: Cog, physiotherapy: HeartPulse, pharmacy: FlaskConical }

const statValue = (id) => STATS.find(s => s.id === id)

/* The numbers we show, each with where it comes from. */
const PROOF = [
  { value: `${statValue('students')?.value ?? 54}`, label: 'students in Season 1' },
  { value: `${statValue('sessions')?.value ?? 27}`, label: 'live revision sessions' },
  { value: '80%', label: 'pass rate', note: '32 of 40 students who shared their Test 1 grades scored 50% or more.' },
  { value: '4.7 ★', label: 'student rating', note: 'Average of 16 student feedback forms from our Season 1 physics session.' },
]

/* Season 2, term 1 figures, as of 21 December 2026. From the booking
   sheets (Season Master) and the website's sign-ups. No money figures. */
const SEASON2 = [
  { value: '71', label: 'students this term' },
  { value: '150', label: 'revision bookings' },
  { value: '274', label: 'students signed up on the website' },
  { value: '8', label: 'modules across 3 tracks' },
  { value: '1 in 3', label: 'students came back for another revision' },
  { value: '7', label: 'instructors taught this term' },
]

const OFFER = [
  { icon: Target, title: 'Built around your exam', text: 'Every revision follows your module\'s UH syllabus, so you only study what is tested.' },
  { icon: FileText, title: 'Videos, past papers and PDF sheets', text: 'Short video revisions, past-paper walkthroughs and revision sheets for each module.' },
  { icon: MessageCircle, title: 'WhatsApp tutoring, 24/7', text: 'Ask your instructor directly whenever you get stuck.' },
]

export default function Home() {
  const { instructors, loading } = useCatalog()
  const founder = FOUNDERS[0]
  const { user } = useAuth()

  // null while loading, so the hero keeps the card's space and nothing jumps.
  const [allNews, setAllNews] = useState(null)
  useEffect(() => {
    let alive = true
    loadNews().then(n => { if (alive) setAllNews(n) })
    return () => { alive = false }
  }, [])
  const news = allNews && forStudent(allNews, user)
  const withNews = !news || news.length > 0

  // The hero moves with the student's own major, or with what the first news is about.
  const hero = useRef(null)
  const scene = [user?.majorSubject, news?.[0]?.subject].find(m => SUBJECT_ICONS[m]) || 'engineering'

  // Show the years the admin portal has switched on in the store (all of them if that can't be read).
  const [hidden, setHidden] = useState(() => new Set())
  useEffect(() => {
    let alive = true
    supabase.from('subject_visibility').select('subject, study_level, visible')
      .then(({ data }) => {
        if (!alive || !data) return
        setHidden(new Set(data.filter(r => r.visible === false).map(r => `${r.subject}/${r.study_level}`)))
      }, () => {})
    return () => { alive = false }
  }, [])
  const subjects = UH_SUBJECTS.map(s => ({ ...s, tracks: s.tracks.filter(t => !hidden.has(`${s.id}/${t.id}`)) }))

  return (
    <div className="bg-white">

      {/* ── Hero ── */}
      <section ref={hero} className="relative overflow-hidden" style={{ background: 'linear-gradient(160deg, #0a1628 0%, #0d2552 100%)' }}>
        {news !== null && <MajorScene major={scene} tapOn={hero} />}
        <div className="absolute inset-0 pointer-events-none" style={{ background: 'linear-gradient(90deg, rgba(10,22,40,0.82) 0%, rgba(10,22,40,0.62) 50%, rgba(10,22,40,0.15) 100%)' }} />
        <div className="absolute inset-0 pointer-events-none"
          style={{ background: 'radial-gradient(60% 50% at 50% 0%, rgba(26,111,212,0.25), transparent 70%)' }} />
        {/* The menu floats over the hero; the news line sits right under it. */}
        <div className="relative pt-20 min-h-[124px]"><NewsBar item={news?.[0]} /></div>
        <div className="relative px-5"><PersonalNote /></div>
        <div className={`relative mx-auto px-5 sm:px-6 pt-6 pb-16 sm:pt-12 sm:pb-24 ${withNews
          ? 'max-w-7xl grid gap-10 lg:gap-14 items-center lg:grid-cols-2 text-center lg:text-left'
          : 'max-w-5xl text-center'}`}>
          {withNews && (
            <div className="min-w-0 lg:order-2">
              {news ? <NewsCarousel key={news.map(n => n.id).join()} items={news} /> : <div className="rounded-3xl bg-white/5 min-h-[420px]" aria-hidden="true" />}
            </div>
          )}
          <div className="min-w-0">
          <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}
            className="font-bold text-white mb-6 text-balance"
            style={{ fontFamily: 'Playfair Display, serif', fontSize: withNews ? 'clamp(2.1rem, 4.6vw, 3.6rem)' : 'clamp(2.1rem, 6vw, 4rem)', lineHeight: 1.12 }}>
            Pass your university modules.<br />
            <span style={{ color: '#f0a500' }}>Excel in your exams.</span>
          </motion.h1>

          <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15, duration: 0.6 }}
            className={`text-white/70 max-w-2xl mb-8 leading-relaxed mx-auto ${withNews ? 'lg:mx-0' : ''}`} style={{ fontSize: 'clamp(1rem, 2.3vw, 1.2rem)' }}>
            Focused revision packages for University of Hertfordshire modules, built around what your exam tests.
          </motion.p>

          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 0.6 }}
            className={`flex flex-col sm:flex-row items-center justify-center gap-3 ${withNews ? 'lg:justify-start' : ''}`}>
            <Link to="/store" className="btn-accent text-base px-7 py-3.5 w-full sm:w-auto justify-center">
              <ShoppingCart className="w-4 h-4" /> Browse modules
            </Link>
            <WhatsAppTutorButton size="lg" message="Hi Nexus 101! I'm interested in your revision modules." variant="outline" />
          </motion.div>

          <motion.ul initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5, duration: 0.6 }}
            className={`mt-10 flex flex-wrap justify-center gap-x-8 gap-y-2 text-sm text-white/60 ${withNews ? 'lg:justify-start' : ''}`}>
            <li><span className="text-white font-semibold">{PROOF[0].value}</span> {PROOF[0].label}</li>
            <li><span className="text-white font-semibold">{PROOF[2].value}</span> {PROOF[2].label}</li>
            <li><span className="text-white font-semibold">{PROOF[3].value}</span> {PROOF[3].label}</li>
          </motion.ul>
          </div>
        </div>
      </section>

      {/* ── Choose your course ── */}
      <section className="py-20 sm:py-24">
        <div className="max-w-6xl mx-auto px-5 sm:px-6">
          <SectionHead title="Choose your course" text="Pick your major and year to see its revision modules." />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {subjects.map(s => {
              const Icon = SUBJECT_ICONS[s.id] || Cog
              return (
                <Reveal key={s.id} className="rounded-2xl border border-gray-200 overflow-hidden hover:border-primary/40 hover:shadow-lg hover:-translate-y-1 transition-all bg-white">
                  <div className="relative h-40" style={{ background: 'linear-gradient(160deg, #0a1628, #0d2552)' }}>
                    {SUBJECT_ICONS[s.id] ? <MajorScene major={s.id} /> : <Icon className="absolute inset-0 m-auto w-10 h-10 text-white" />}
                  </div>
                  <div className="p-6">
                  <h3 className="text-lg font-bold text-gray-900 mb-1">{s.label}</h3>
                  <p className="text-sm text-gray-500 mb-5 leading-relaxed">{s.description}</p>
                  {s.tracks.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {s.tracks.map(t => (
                        <Link key={t.id} to={`/store/uh/${s.id}/${t.id}`}
                          className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg text-sm font-semibold text-primary bg-primary/5 hover:bg-primary hover:text-white transition-colors">
                          {t.label} <ChevronRight className="w-3.5 h-3.5" />
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <Link to={`/store/uh/${s.id}`} className="text-sm font-semibold text-primary inline-flex items-center gap-1">
                      See modules <ChevronRight className="w-3.5 h-3.5" />
                    </Link>
                  )}
                  </div>
                </Reveal>
              )
            })}
          </div>
        </div>
      </section>

      <StudentRoad />

      {/* ── What you get ── */}
      <section className="py-20 sm:py-24" style={{ background: '#f8faff' }}>
        <div className="max-w-6xl mx-auto px-5 sm:px-6">
          <SectionHead title="What you get" text="Everything you need for one module, in one place." />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
            {OFFER.map(({ icon: Icon, title, text }) => (
              <Reveal key={title}>
                <Icon className="w-6 h-6 text-primary mb-4" />
                <h3 className="font-bold text-gray-900 mb-2">{title}</h3>
                <p className="text-sm text-gray-600 leading-relaxed">{text}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── Season 2 so far ── */}
      <section className="py-20 sm:py-24" style={{ background: '#f8faff' }}>
        <div className="max-w-6xl mx-auto px-5 sm:px-6">
          <SectionHead title="Season 2 so far" text="Our first term of Season 2, up to 21 December 2026." />
          <Reveal className="grid grid-cols-2 lg:grid-cols-3 gap-y-10 gap-x-6">
            {SEASON2.map(p => (
              <div key={p.label} className="border-l-2 pl-5" style={{ borderColor: '#0047AB' }}>
                <p className="text-4xl sm:text-5xl font-bold text-gray-900 mb-1" style={{ fontFamily: 'Playfair Display, serif' }}><CountUp text={p.value} /></p>
                <p className="text-sm text-gray-500">{p.label}</p>
              </div>
            ))}
          </Reveal>
        </div>
      </section>

      {/* ── Season 1 in numbers ── */}
      <section className="py-20 sm:py-24">
        <div className="max-w-6xl mx-auto px-5 sm:px-6">
          <SectionHead title="Season 1 in numbers" />
          <Reveal className="grid grid-cols-2 lg:grid-cols-4 gap-y-10 gap-x-6">
            {PROOF.map(p => (
              <div key={p.label} className="border-l-2 pl-5" style={{ borderColor: '#0047AB' }}>
                <p className="text-4xl sm:text-5xl font-bold text-gray-900 mb-1" style={{ fontFamily: 'Playfair Display, serif' }}><CountUp text={p.value} /></p>
                <p className="text-sm text-gray-500">{p.label}</p>
              </div>
            ))}
          </Reveal>
          <Reveal className="mt-8 space-y-1 text-xs text-gray-400">
            {PROOF.filter(p => p.note).map(p => (
              <p key={p.label}>{p.value} {p.label}: {p.note}</p>
            ))}
          </Reveal>
        </div>
      </section>

      {/* ── Instructors ── */}
      <section className="py-20 sm:py-24" style={{ background: '#f8faff' }}>
        <div className="max-w-6xl mx-auto px-5 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <SectionHead title="Meet your instructors"
              text={loading ? 'Each one focuses on the modules they teach.' : `${instructors.length} instructors, each focused on the modules they teach.`} />
            <Reveal className="mb-10">
              <Link to="/team" className="text-sm font-semibold text-primary inline-flex items-center gap-1 hover:gap-2 transition-all">
                Meet the team <ArrowRight className="w-4 h-4" />
              </Link>
            </Reveal>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {loading
              ? [...Array(8)].map((_, i) => <div key={i} className="h-20 rounded-xl bg-white animate-pulse" />)
              : instructors.map(ins => (
                <Reveal key={ins.id} className="flex items-center gap-3 p-3 rounded-xl bg-white border border-gray-100">
                  <Avatar photo={ins.photo} initials={ins.initials} name={ins.name}
                    gradientFrom={ins.gradientFrom} gradientTo={ins.gradientTo} size={48} rounded="rounded-full" />
                  <div className="min-w-0">
                    <p className="font-semibold text-gray-900 text-sm truncate">{ins.name}</p>
                    <p className="text-xs text-gray-500 truncate">{ins.role}</p>
                  </div>
                </Reveal>
              ))}
          </div>
        </div>
      </section>

      {/* ── Founder ── */}
      {founder && (
        <section className="py-20 sm:py-24">
          <div className="max-w-4xl mx-auto px-5 sm:px-6">
            <Reveal className="flex flex-col sm:flex-row items-center sm:items-start gap-8">
              <Avatar photo={founder.photo} initials={founder.initials} name={founder.name}
                gradientFrom={founder.gradientFrom} gradientTo={founder.gradientTo} size={128} rounded="rounded-full" objectPosition="center 20%" />
              <div className="text-center sm:text-left">
                <p className="text-xs font-semibold text-primary uppercase tracking-wider mb-1">Who started Nexus 101</p>
                <h2 className="text-2xl font-bold text-gray-900 mb-1" style={{ fontFamily: 'Playfair Display, serif' }}>{founder.name}</h2>
                <p className="text-sm text-gray-500 mb-4">Founder and CEO</p>
                <p className="text-gray-600 leading-relaxed mb-4">{founder.bio}</p>
                <div className="flex items-center justify-center sm:justify-start gap-2">
                  {founder.linkedin && (
                    <a href={founder.linkedin} target="_blank" rel="noopener noreferrer" aria-label="LinkedIn" className="p-2 rounded-lg text-gray-400 hover:text-primary hover:bg-blue-50 transition-colors">
                      <Linkedin className="w-4 h-4" />
                    </a>
                  )}
                  {founder.instagram && (
                    <a href={founder.instagram} target="_blank" rel="noopener noreferrer" aria-label="Instagram" className="p-2 rounded-lg text-gray-400 hover:text-primary hover:bg-blue-50 transition-colors">
                      <Instagram className="w-4 h-4" />
                    </a>
                  )}
                  <Link to="/team" className="ml-2 text-sm font-semibold text-primary inline-flex items-center gap-1 hover:gap-2 transition-all">
                    Read more <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </Reveal>
          </div>
        </section>
      )}

      {/* ── GPA calculator ── */}
      <section className="pb-20 sm:pb-24">
        <div className="max-w-6xl mx-auto px-5 sm:px-6">
          <Reveal className="rounded-2xl border border-gray-200 p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center gap-5">
            <div className="shrink-0 w-12 h-12 rounded-xl flex items-center justify-center" style={{ background: '#eef4ff', color: '#0047AB' }}>
              <Calculator className="w-6 h-6" />
            </div>
            <div className="flex-1">
              <h2 className="text-xl font-bold text-gray-900 mb-1">Free GPA calculator for every UH GAF programme</h2>
              <p className="text-sm text-gray-500">Pick your programme and level, enter your marks and see your GPA straight away.</p>
            </div>
            <Link to="/gpa-calculator" className="btn-primary text-sm whitespace-nowrap">
              Open the calculator <ChevronRight className="w-4 h-4" />
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ── Final call ── */}
      <section style={{ background: 'linear-gradient(160deg, #0a1628 0%, #0d2552 100%)' }}>
        <div className="max-w-4xl mx-auto px-5 sm:px-6 py-20 text-center">
          <Reveal>
            <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4" style={{ fontFamily: 'Playfair Display, serif' }}>
              Ready for your next exam?
            </h2>
            <p className="text-white/65 mb-8">One-time payment per module.</p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link to="/store" className="btn-accent text-base px-8 py-3.5">
                <ShoppingCart className="w-5 h-5" /> Browse modules
              </Link>
              <Link to="/contact" className="btn-outline text-base px-8 py-3.5">
                Talk to us <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </Reveal>
        </div>
      </section>
    </div>
  )
}
