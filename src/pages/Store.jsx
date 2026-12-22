import { useState, useRef, useMemo, useEffect, useCallback } from 'react'
import { Link, useSearchParams, useParams, Navigate } from 'react-router-dom'
import { motion, useInView, AnimatePresence } from 'framer-motion'
import {
  CheckCircle2, Search, ArrowRight, ArrowLeft, PlayCircle,
  BookOpen, GraduationCap,
  Layers, X, ChevronRight, Package, Tag, ShoppingCart, EyeOff, Flame,
} from 'lucide-react'

import { supabase } from '../lib/supabase'
import { usableMap, formAnswer, bundleFits } from '../lib/cart'
import CartToggle from '../components/CartToggle'
import { useDiscounts, priceFor } from '../lib/discounts'
import Price from '../components/Price'
import { useCatalog } from '../hooks/useCatalog'
import { UH_SUBJECTS } from '../data/constants'
import WhatsAppGroupPopup from '../components/WhatsAppGroupPopup'
import { LEVEL_EXTRAS, isRealLink } from '../data/levelAnnouncements'

/* ─── Subject icon map ───────────────────────── */
const SUBJECT_ICONS = {
  engineering:   '⚙️',
  physiotherapy: '🩺',
  pharmacy:      '💊',
}
const TRACK_ICONS = {
  'ifp':     '🎓',
  'level-4': '📘',
  'level-5': '📗',
}

const fadeUp = {
  hidden: { opacity: 0, y: 28 },
  show:   { opacity: 1, y: 0, transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] } },
}
const stagger = { show: { transition: { staggerChildren: 0.08 } } }

/* ─── University category chip (multi-uni bar) ── */
function UniversityChip({ uni, isActive, onClick, count }) {
  return (
    <button
      onClick={onClick}
      className={`group flex items-center gap-3 px-4 py-3 rounded-2xl border-2 transition-all flex-shrink-0 ${isActive
        ? 'border-primary shadow-lg scale-[1.02]'
        : 'border-gray-200 hover:border-primary/40 bg-white'
      }`}
      style={isActive ? { background: `linear-gradient(135deg, ${uni.color}, ${uni.color}dd)` } : {}}
    >
      <div
        className="w-10 h-10 rounded-xl flex items-center justify-center text-xl flex-shrink-0"
        style={{ background: isActive ? 'rgba(255,255,255,0.18)' : `${uni.color}15` }}
      >
        <span style={{ filter: isActive ? 'brightness(0) invert(1)' : 'none' }}>{uni.icon}</span>
      </div>
      <div className="text-left min-w-0">
        <p className={`text-xs font-mono uppercase tracking-widest ${isActive ? 'text-white/70' : 'text-gray-400'}`}>
          {uni.shortName}
        </p>
        <p className={`text-sm font-semibold ${isActive ? 'text-white' : 'text-gray-900'}`}>
          {count} subject{count !== 1 ? 's' : ''}
        </p>
      </div>
    </button>
  )
}

/* ─── Subject card ───────────────────────────── */
function SubjectCard({ subject, uniId }) {
  const dest = subject.tracks.length === 1
    ? `/store/${uniId}/${subject.id}/${subject.tracks[0].id}`
    : `/store/${uniId}/${subject.id}`

  return (
    <motion.div variants={fadeUp} whileHover={{ y: -6 }} className="group">
      <Link
        to={dest}
        className="block rounded-3xl overflow-hidden bg-white shadow-md border border-gray-100 transition-shadow hover:shadow-2xl"
      >
        <div
          className="h-44 relative overflow-hidden flex flex-col items-center justify-center p-6"
          style={{ background: `linear-gradient(135deg, ${subject.gradientFrom}, ${subject.gradientTo})` }}
        >
          <div className="absolute inset-0 opacity-15"
            style={{
              backgroundImage: 'radial-gradient(circle at 30% 20%, white 1px, transparent 1px), radial-gradient(circle at 70% 80%, white 1px, transparent 1px)',
              backgroundSize: '32px 32px',
            }}
          />
          <div className="absolute -right-10 -top-10 w-44 h-44 rounded-full bg-white/10" />
          <div className="relative z-10 text-center">
            <div className="text-6xl mb-2 select-none">{SUBJECT_ICONS[subject.id] ?? '📚'}</div>
          </div>
        </div>
        <div className="p-6">
          <h3 className="text-xl font-bold text-gray-900 mb-1 leading-tight" style={{ fontFamily: 'Playfair Display, serif' }}>
            {subject.label}
          </h3>
          <p className="text-sm text-gray-500 mb-4 leading-relaxed">{subject.description}</p>
          <div className="flex items-center justify-between pt-4 border-t border-gray-100">
            <span className="text-xs text-gray-400">
              {subject.tracks.length === 1 ? subject.tracks[0].label : `${subject.tracks.length} tracks`}
            </span>
            <span className="text-sm font-semibold text-primary group-hover:gap-2 flex items-center gap-1 transition-all">
              {subject.tracks.length === 1 ? 'View modules' : 'Choose track'}
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </div>
      </Link>
    </motion.div>
  )
}

/* ─── Free revision card (same look as on a module page) ── */
function FreeRevisionCard({ revision }) {
  return (
    <motion.div variants={fadeUp} initial="hidden" animate="show" className="mb-6">
      <div className="bg-white rounded-2xl shadow-md border border-gray-100 overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5 p-6">
          <div className="flex items-center gap-5 flex-1 min-w-0">
            <div
              className="w-14 h-14 rounded-2xl flex items-center justify-center text-2xl flex-shrink-0 select-none"
              style={{ background: 'linear-gradient(135deg, #dcfce7, #bbf7d0)' }}
            >
              🎬
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-0.5">
                <p className="font-bold text-gray-900 text-base leading-snug break-words">{revision.title}</p>
                <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest rounded-full bg-emerald-100 text-emerald-700">
                  Free
                </span>
              </div>
              {revision.subtitle && <p className="text-xs text-gray-400">{revision.subtitle}</p>}
            </div>
          </div>
          <div className="flex-shrink-0">
            <a
              href={revision.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white transition-all hover:scale-[1.04] shadow w-full sm:w-auto"
              style={{ background: 'linear-gradient(135deg, #16a34a, #15803d)' }}
            >
              <PlayCircle className="w-4 h-4" /> Watch Free
            </a>
          </div>
        </div>
        <div className="h-0.5" style={{ background: 'linear-gradient(90deg, #16a34a, #4ade80)' }} />
      </div>
    </motion.div>
  )
}

/* ─── Track card ─────────────────────────────── */
function TrackCard({ track, subject, uniId }) {
  return (
    <motion.div variants={fadeUp} whileHover={{ y: -6 }} className="group">
      <Link
        to={`/store/${uniId}/${subject.id}/${track.id}`}
        className="block rounded-3xl overflow-hidden bg-white shadow-md border border-gray-100 transition-shadow hover:shadow-2xl"
      >
        <div
          className="h-44 relative overflow-hidden flex flex-col items-center justify-center p-6"
          style={{ background: `linear-gradient(135deg, ${subject.gradientFrom}, ${subject.gradientTo})` }}
        >
          <div className="absolute inset-0 opacity-15"
            style={{
              backgroundImage: 'radial-gradient(circle at 30% 20%, white 1px, transparent 1px), radial-gradient(circle at 70% 80%, white 1px, transparent 1px)',
              backgroundSize: '32px 32px',
            }}
          />
          <div className="absolute -right-10 -top-10 w-44 h-44 rounded-full bg-white/10" />
          <div className="relative z-10 text-center">
            <div className="text-6xl mb-2 select-none">{TRACK_ICONS[track.id] ?? '📚'}</div>
            <p className="text-white/80 text-xs font-mono tracking-widest uppercase">{track.label}</p>
          </div>
        </div>
        <div className="p-6">
          <h3 className="text-xl font-bold text-gray-900 mb-1 leading-tight" style={{ fontFamily: 'Playfair Display, serif' }}>
            {subject.label} — {track.label}
          </h3>
          <p className="text-sm text-gray-500 mb-4 leading-relaxed">{track.description}</p>
          <div className="flex items-center justify-end pt-4 border-t border-gray-100">
            <span className="text-sm font-semibold text-primary group-hover:gap-2 flex items-center gap-1 transition-all">
              View modules <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </div>
      </Link>
    </motion.div>
  )
}

/* ─── Module card ────────────────────────────── */
/* What the store card's Add to cart puts in the cart: the whole module when it
   has a module price, or its only test. Null when the cart is off for the level
   or the level's order form has no box for it. */
function moduleCartEntry(course, cart) {
  if (!cart?.on) return null
  const items = cart.items?.[course.id] || []
  const base = { courseSlug: course.id, courseTitle: course.title, subject: course.subject, level: course.studyLevel }
  const fits = (slug) => !cart.map || formAnswer(cart.map, course.id, slug) != null
  if (items.length > 1 && course.bundlePrice != null && fits(null)) {
    return { entry: { ...base, itemId: null, itemSlug: null, itemTitle: null, price: Number(course.bundlePrice) }, label: 'Add whole module' }
  }
  if (items.length === 1 && fits(items[0].slug)) {
    const it = items[0]
    return { entry: { ...base, itemId: it.id, itemSlug: it.slug, itemTitle: it.title, price: Number(it.price_egp) }, label: 'Add to cart' }
  }
  // Several tests and no module price: each test the form has gets its own row.
  const rows = items.filter(it => fits(it.slug)).map(it => ({
    entry: { ...base, itemId: it.id, itemSlug: it.slug, itemTitle: it.title, price: Number(it.price_egp) },
  }))
  return rows.length ? { rows } : null
}

function ModuleCard({ course, university, cart }) {
  const cartPick = moduleCartEntry(course, cart)
  const discounts = cart?.discounts
  const own = cartPick?.entry ? priceFor(cartPick.entry, discounts) : null
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: '-60px' })

  return (
    <motion.div
      ref={ref}
      variants={fadeUp}
      initial="hidden"
      animate={inView ? 'show' : 'hidden'}
      whileHover={{ y: -4 }}
      className="rounded-2xl overflow-hidden bg-white shadow-md border border-gray-100 flex flex-col transition-shadow hover:shadow-xl"
    >
      <div
        className="h-44 flex flex-col justify-end p-6 relative overflow-hidden"
        style={{ background: `linear-gradient(135deg, ${course.gradientFrom}, ${course.gradientTo})` }}
      >
        {course.badge && (
          <span className="absolute top-4 right-4 text-xs font-bold px-3 py-1 rounded-full"
            style={{ background: '#f0a500', color: '#0a1628' }}>
            {course.badge}
          </span>
        )}
        <div className="absolute -right-8 -top-8 w-40 h-40 rounded-full bg-white/10" />
        {university && (
          <span className="absolute bottom-4 right-4 text-[10px] font-bold uppercase tracking-widest text-white/80 px-2 py-1 rounded-md backdrop-blur-sm"
            style={{ background: 'rgba(0,0,0,0.25)' }}>
            {university.shortName}
          </span>
        )}
        <span className="text-5xl mb-2 select-none relative z-10">{course.icon}</span>
        <h3 className="text-white font-bold text-xl leading-tight relative z-10" style={{ fontFamily: 'Playfair Display, serif' }}>
          {course.title}
        </h3>
        <p className="text-white/70 text-sm mt-1 relative z-10">{course.subtitle}</p>
        {course.instructors && course.instructors.length > 0 && (
          <p className="text-white/60 text-xs mt-1 relative z-10 font-medium">
            Taught by {course.instructors.map(ins => ins.name).join(' & ')}
          </p>
        )}
      </div>

      <div className="p-6 flex-1 flex flex-col">
        <p className="text-gray-500 text-sm mb-5 leading-relaxed">{course.description}</p>

        {course.topics && course.topics.length > 0 && (
          <ul className="space-y-1.5 mb-5 flex-1">
            {course.topics.slice(0, 4).map(topic => (
              <li key={topic} className="flex items-start gap-2 text-sm text-gray-600">
                <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                {topic}
              </li>
            ))}
            {course.topics.length > 4 && (
              <li className="text-xs text-gray-400 pl-6">+ {course.topics.length - 4} more topics</li>
            )}
          </ul>
        )}

        <div className="pt-5 space-y-2.5" style={{ borderTop: '1px solid #f1f5f9' }}>
          {cartPick?.entry && own.price < own.full && <div className="text-right"><Price {...own} /></div>}
          {cartPick?.entry && <CartToggle entry={cartPick.entry} label={cartPick.label} full />}
          {cartPick?.rows && cartPick.rows.map(r => (
            <div key={r.entry.itemId} className="flex items-center justify-between gap-3 rounded-xl border border-gray-100 px-3 py-2">
              <div className="min-w-0">
                <p className="text-sm font-medium text-gray-800 truncate">{r.entry.itemTitle}</p>
                <Price {...priceFor(r.entry, discounts)} className="text-xs text-gray-500" />
              </div>
              <CartToggle entry={r.entry} compact />
            </div>
          ))}
          <Link
            to={`/module/${course.id}`}
            className="w-full flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold text-white transition-all hover:scale-[1.02] shadow-md"
            style={{ background: `linear-gradient(135deg, ${course.gradientFrom}, ${course.gradientTo})` }}
          >
            <BookOpen className="w-4 h-4" /> View Tests
          </Link>
        </div>
      </div>
    </motion.div>
  )
}

/* ─── Featured Bundle Hero Card ─────────────────
   Only rendered when bundle.is_featured === true.
   Every other bundle uses the plain card below.
   ──────────────────────────────────────────────── */
function FeaturedBundleCard({ bundle, componentsList, buyFormUrl, cartEntry, listPrice, realPrice, savingsEgp, discountPct }) {
  return (
    <div
      style={{
        transform: 'scale(1.04)',
        transformOrigin: 'center',
        zIndex: 10,
        position: 'relative',
      }}
    >
      {/* Outer glow ring */}
      <div
        style={{
          position: 'absolute',
          inset: '-3px',
          borderRadius: '20px',
          background: 'linear-gradient(135deg, #f0a500, #d97706, #fbbf24, #f0a500)',
          backgroundSize: '300% 300%',
          animation: 'shimmer 3s linear infinite',
          zIndex: 0,
        }}
      />

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        style={{
          borderRadius: '16px',
          position: 'relative',
          zIndex: 1,
          overflow: 'hidden',
          background: 'linear-gradient(160deg, #fffbeb 0%, #ffffff 60%, #fff7ed 100%)',
          boxShadow: '0 8px 40px rgba(240,165,0,0.28), 0 2px 8px rgba(0,0,0,0.08)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '1.5rem',
          minHeight: '220px',
        }}
      >
        {/* Subtle shimmer overlay on card */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: 'linear-gradient(105deg, transparent 40%, rgba(255,200,50,0.08) 50%, transparent 60%)',
            backgroundSize: '200% 100%',
            animation: 'shimmer 2.8s linear infinite',
            pointerEvents: 'none',
            zIndex: 0,
          }}
        />

        {/* Decorative corner burst */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            width: '112px',
            height: '112px',
            borderBottomLeftRadius: '9999px',
            background: 'linear-gradient(135deg, rgba(251,191,36,0.35), rgba(240,165,0,0.15))',
            pointerEvents: 'none',
            zIndex: 0,
          }}
        />

        {/* ── Angled "Best Offer" ribbon (top-left) ── */}
        <div
          style={{
            position: 'absolute',
            top: '18px',
            left: '-38px',
            width: '148px',
            transform: 'rotate(-45deg)',
            background: 'linear-gradient(90deg, #d97706, #f0a500)',
            color: '#fff',
            textAlign: 'center',
            fontSize: '10px',
            fontWeight: 800,
            letterSpacing: '0.03em',
            padding: '5px 0',
            boxShadow: '0 2px 8px rgba(240,165,0,0.45)',
            zIndex: 20,
            pointerEvents: 'none',
            lineHeight: 1.2,
          }}
        >
          <motion.span
            animate={{ scale: [1, 1.06, 1] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}
          >
            🔥 Best Offer
          </motion.span>
        </div>

        {/* ── Card content (z-10 so it sits above overlays) ── */}
        <div style={{ position: 'relative', zIndex: 10, marginBottom: '1.25rem' }}>
          {/* Badge row — single consolidated pill */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px', flexWrap: 'wrap', paddingLeft: '4px' }}>
            <motion.span
              animate={{ boxShadow: ['0 0 0 0 rgba(240,165,0,0.5)', '0 0 0 6px rgba(240,165,0,0)', '0 0 0 0 rgba(240,165,0,0)'] }}
              transition={{ duration: 2.2, repeat: Infinity }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '4px 12px',
                borderRadius: '9999px',
                background: 'linear-gradient(135deg, #f0a500, #d97706)',
                color: '#fff',
                fontWeight: 800,
                fontSize: '11px',
                boxShadow: '0 2px 10px rgba(240,165,0,0.4)',
              }}
            >
              <Flame style={{ width: '12px', height: '12px' }} />
              Best Value{discountPct > 0 ? ` — Save ${discountPct}%` : ''}
            </motion.span>
          </div>

          <h3
            style={{
              fontSize: '1.125rem',
              fontWeight: 700,
              color: '#111827',
              marginBottom: '8px',
              fontFamily: 'Playfair Display, serif',
              lineHeight: 1.3,
            }}
          >
            {bundle.name}
          </h3>
          <p style={{ fontSize: '12px', color: '#6b7280', lineHeight: 1.6 }}>
            <span style={{ fontWeight: 600, color: '#374151' }}>Includes:</span>{' '}
            {componentsList || 'Full module access'}
          </p>
        </div>

        {/* ── Price + CTA ── */}
        <div
          style={{
            borderTop: '1px solid rgba(240,165,0,0.2)',
            paddingTop: '1rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1rem',
            position: 'relative',
            zIndex: 10,
          }}
        >
          <div>
            {listPrice > realPrice && (
              <p style={{ fontSize: '12px', color: '#9ca3af', textDecoration: 'line-through', fontWeight: 500, lineHeight: 1, marginBottom: '2px' }}>
                {listPrice.toLocaleString()} EGP
              </p>
            )}
            <p style={{ fontSize: '1.5rem', fontWeight: 800, color: '#111827', lineHeight: 1 }}>
              {realPrice.toLocaleString()}
            </p>
            <p style={{ fontSize: '10px', color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '0.08em', marginTop: '2px', display: 'flex', alignItems: 'center', gap: '3px' }}>
              <Tag style={{ width: '10px', height: '10px' }} /> EGP
            </p>
          </div>

          {cartEntry ? (
            <CartToggle entry={cartEntry} />
          ) : buyFormUrl ? (
            <motion.a
              href={buyFormUrl}
              target="_blank"
              rel="noopener noreferrer"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.97 }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 18px',
                borderRadius: '12px',
                fontSize: '14px',
                fontWeight: 700,
                color: '#fff',
                background: 'linear-gradient(135deg, #f0a500, #d97706)',
                boxShadow: '0 4px 16px rgba(240,165,0,0.45)',
                textDecoration: 'none',
                flexShrink: 0,
              }}
            >
              <ShoppingCart style={{ width: '16px', height: '16px' }} /> Buy This Bundle
            </motion.a>
          ) : (
            <button
              disabled
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 18px',
                borderRadius: '12px',
                fontSize: '14px',
                fontWeight: 600,
                background: '#e5e7eb',
                color: '#9ca3af',
                cursor: 'not-allowed',
                opacity: 0.6,
                flexShrink: 0,
              }}
            >
              <ShoppingCart style={{ width: '16px', height: '16px' }} /> Coming soon
            </button>
          )}
        </div>
      </motion.div>
    </div>
  )
}

/* ═══════════════════════════════════════════════
   Main Store component — handles 3 levels:
     /store                        → subject selection
     /store/:university/:subject   → track selection
     /store/:university/:subject/:track → module list
   ═══════════════════════════════════════════════ */
export default function Store() {
  const { university: uniParam, subject: subjectParam, track: trackParam } = useParams()
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const { courses, universities, loading } = useCatalog()

  /* ── Bundles & Tab state ── */
  const [bundles, setBundles] = useState([])
  const [bundlesLoading, setBundlesLoading] = useState(false)
  const [activeTab, setActiveTab] = useState('individual')

  /* Reset tab on route segment change */
  useEffect(() => {
    setActiveTab('individual')
  }, [subjectParam, trackParam])

  /* ── WhatsApp group popup state ── */
  const [waPopupOpen, setWaPopupOpen] = useState(false)
  const handleWaClose = useCallback(() => setWaPopupOpen(false), [])

  /* Open popup every time the user arrives at a modules page */
  useEffect(() => {
    if (subjectParam && trackParam && !LEVEL_EXTRAS[`${subjectParam}/${trackParam}`]?.hideWhatsAppPopup) {
      setWaPopupOpen(true)
    } else {
      setWaPopupOpen(false)
    }
  }, [subjectParam, trackParam])

  /* ── Free revision cards per level (edited in the admin portal) ──
     null until loaded; falls back to LEVEL_EXTRAS if the table can't be read. */
  const [freeRevisionMap, setFreeRevisionMap] = useState(null)
  useEffect(() => {
    let alive = true
    supabase
      .from('level_free_revisions')
      .select('subject, study_level, title, subtitle, href, position')
      .eq('published', true)
      .order('position')
      .then(({ data, error }) => {
        if (!alive || error || !data) return
        const map = {}
        data.forEach(r => {
          const key = `${r.subject}/${r.study_level}`
          ;(map[key] ||= []).push({ title: r.title, subtitle: r.subtitle, href: r.href })
        })
        setFreeRevisionMap(map)
      }, () => {})
    return () => { alive = false }
  }, [])

  /* ── Subject visibility ── */
  // Map key: "subject/study_level" → true | false
  const [visibilityMap, setVisibilityMap] = useState({})
  const [visibilityReady, setVisibilityReady] = useState(false)
  // Map key: "subject/study_level" → string | null
  const [waGroupUrlMap, setWaGroupUrlMap] = useState({})
  // Map key: "subject/study_level" → { on, map } for the level's cart
  const [cartLevels, setCartLevels] = useState({})
  // Tests of this level's modules, by module slug, so store cards can add to cart
  const [levelItems, setLevelItems] = useState({})
  const cartLevel = cartLevels[`${subjectParam}/${trackParam}`]
  const cartOn = !!cartLevel?.on

  useEffect(() => {
    if (!cartOn || !subjectParam || !trackParam) { setLevelItems({}); return }
    let alive = true
    supabase
      .from('course_items')
      .select('id, slug, title, price_egp, order_index, course:courses!inner(slug, subject, study_level)')
      .eq('published', true)
      .eq('course.subject', subjectParam)
      .eq('course.study_level', trackParam)
      .order('order_index')
      .then(({ data }) => {
        if (!alive) return
        const byCourse = {}
        ;(data || []).forEach(it => { if (it.course?.slug) (byCourse[it.course.slug] ||= []).push(it) })
        setLevelItems(byCourse)
      }, () => {})
    return () => { alive = false }
  }, [cartOn, subjectParam, trackParam])
  const discounts = useDiscounts(cartOn && cartLevel.onSite)
  const moduleCart = cartOn ? { on: true, map: cartLevel.map, items: levelItems, discounts } : null

  useEffect(() => {
    async function fetchVisibility() {
      try {
        const { data } = await supabase
          .from('subject_visibility')
          .select('subject, study_level, visible, whatsapp_group_url, cart_enabled, cart_form_url, cart_form_map, booking_on_site')
        if (data) {
          const visMap = {}
          const waMap  = {}
          const cartMap = {}
          data.forEach(row => {
            const key = `${row.subject}/${row.study_level}`
            visMap[key] = row.visible
            waMap[key]  = row.whatsapp_group_url ?? null
            cartMap[key] = { on: !!row.cart_enabled, onSite: !!row.booking_on_site, map: row.booking_on_site ? null : usableMap(row.cart_form_map, row.cart_form_url) }
          })
          setVisibilityMap(visMap)
          setWaGroupUrlMap(waMap)
          setCartLevels(cartMap)
        }
      } catch (_) {
        // silently fall through — all subjects remain visible on error
      } finally {
        setVisibilityReady(true)
      }
    }
    fetchVisibility()
  }, [])

  // Returns true if ANY track for this subject has visible=true.
  // Falls back to true while the fetch is in flight (prevents flash of hidden content).
  const isSubjectVisible = (subjectId) => {
    if (!visibilityReady) return true
    return UH_SUBJECTS
      .find(s => s.id === subjectId)?.tracks
      .some(t => visibilityMap[`${subjectId}/${t.id}`] !== false) ?? true
  }

  // Returns true if this specific subject+track combo is visible.
  const isTrackVisible = (subjectId, trackId) => {
    if (!visibilityReady) return true
    const key = `${subjectId}/${trackId}`
    return key in visibilityMap ? visibilityMap[key] : true
  }

  /* ── Determine navigation level ── */
  const level = trackParam ? 'modules' : subjectParam ? 'tracks' : 'subjects'

  /* ── University chip state (multi-uni /store level only) ── */
  const [activeUni, setActiveUni] = useState(params.get('uni') || 'all')

  /* Sync ?uni= param for the chip bar */
  useEffect(() => {
    if (level !== 'subjects') return
    if (activeUni === 'all') {
      if (params.get('uni')) setParams({}, { replace: true })
    } else {
      setParams({ uni: activeUni }, { replace: true })
    }
    // eslint-disable-next-line
  }, [activeUni, level])

  /* ── Resolve current subject/track from URL ── */
  const currentSubject = subjectParam ? UH_SUBJECTS.find(s => s.id === subjectParam) : null
  const currentTrack   = currentSubject && trackParam
    ? currentSubject.tracks.find(t => t.id === trackParam)
    : null

  /* ── Guards: invalid URL segments → redirect ── */
  if (subjectParam && !currentSubject) {
    return <Navigate to={uniParam ? `/store/uh` : '/store'} replace />
  }
  if (trackParam && !currentTrack) {
    return <Navigate to={`/store/${uniParam}/${subjectParam}`} replace />
  }

  /* ── Single-track subjects skip the track screen (Pharmacy → IFP) ── */
  // Only auto-skip if that sole track is actually visible.
  if (level === 'tracks' && currentSubject && currentSubject.tracks.length === 1) {
    const soleTrack = currentSubject.tracks[0]
    if (isTrackVisible(currentSubject.id, soleTrack.id)) {
      return <Navigate to={`/store/${uniParam}/${subjectParam}/${soleTrack.id}`} replace />
    }
    // Track hidden — fall through to render the "not available" state below
  }

  /* ── Which university are we browsing? ── */
  const effectiveUniId = uniParam
    ?? (universities.length === 1 ? universities[0]?.id : (activeUni !== 'all' ? activeUni : null))

  const currentUni = universities.find(u => u.id === (uniParam ?? effectiveUniId)) ?? null

  /* ── Subjects for the current university ── */
  // UH_SUBJECTS is the source for now; when other unis are added,
  // each uni would have its own subject list.
  // Filter to subjects that have at least one visible track
  const subjectsForUni = UH_SUBJECTS.filter(s => isSubjectVisible(s.id))

  /* ── Filtered courses (module list level) ── */
  const filtered = useMemo(() => {
    let list = courses
    if (uniParam)      list = list.filter(c => c.universityId === uniParam)
    if (subjectParam)  list = list.filter(c => c.subject === subjectParam)
    if (trackParam)    list = list.filter(c => c.studyLevel === trackParam)
    if (search.trim()) {
      const q = search.toLowerCase()
      list = list.filter(c =>
        c.title.toLowerCase().includes(q) ||
        c.subtitle.toLowerCase().includes(q) ||
        (c.topics ?? []).some(t => t.toLowerCase().includes(q))
      )
    }
    return list
  }, [courses, uniParam, subjectParam, trackParam, search])

  /* ── Fetch bundles for current subject + study_level ── */
  useEffect(() => {
    if (level !== 'modules' || !subjectParam || !trackParam) {
      setBundles([])
      return
    }

    let isMounted = true
    setBundlesLoading(true)

    async function fetchBundles() {
      try {
        const { data, error } = await supabase
          .from('bundles')
          .select(`
            id,
            name,
            subject,
            study_level,
            price_egp,
            bundle_components (
              id,
              course_id,
              item_id,
              course:courses (
                id,
                slug,
                title,
                buy_form_url,
                bundle_price_egp,
                price_egp
              ),
              item:course_items (
                id,
                slug,
                title,
                price_egp
              )
            )
          `)
          .eq('subject', subjectParam)
          .eq('study_level', trackParam)
          .eq('published', true)

        if (isMounted) {
          if (error) {
            console.warn('[Store] fetchBundles error:', error.message)
            setBundles([])
          } else {
            setBundles(data || [])
          }
        }
      } catch (err) {
        if (isMounted) {
          console.warn('[Store] fetchBundles threw:', err)
          setBundles([])
        }
      } finally {
        if (isMounted) setBundlesLoading(false)
      }
    }

    fetchBundles()

    return () => {
      isMounted = false
    }
  }, [level, subjectParam, trackParam])

  /* ── Hero gradient + title ── */
  const heroStyle = (level === 'subjects')
    ? 'linear-gradient(135deg, #0a1628 0%, #003380 60%, #0047AB 100%)'
    : currentSubject
      ? `linear-gradient(135deg, ${currentSubject.gradientFrom}, ${currentSubject.gradientTo})`
      : 'linear-gradient(135deg, #0a1628 0%, #003380 60%, #0047AB 100%)'

  /* ── Back link target ── */
  const backHref = level === 'modules'
    ? `/store/${uniParam}/${subjectParam}`  // tracks screen (or /store if single-track auto-skipped, but that means there's only 1 step back)
    : level === 'tracks'
      ? '/store'
      : null

  /* ── Breadcrumb nodes ── */
  const crumbs = [
    { label: 'Store', to: '/store' },
    ...(level !== 'subjects' && currentSubject ? [{ label: currentSubject.label, to: `/store/${uniParam}/${subjectParam}` }] : []),
    ...(level === 'modules' && currentTrack ? [{ label: currentTrack.label, to: null }] : []),
  ]

  return (
    <div>
      {/* ── Hero ── */}
      <div
        className="pt-36 sm:pt-28 pb-16 text-center relative overflow-hidden"
        style={{ background: heroStyle }}
      >
        <div className="absolute inset-0 opacity-5"
          style={{
            backgroundImage: 'linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />
        <div className="relative max-w-3xl mx-auto px-4">
          {level === 'subjects' ? (
            /* Top-level: fixed store hero */
            <>

              <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
                className="text-3xl sm:text-4xl md:text-5xl font-bold text-white mb-4"
                style={{ fontFamily: 'Playfair Display, serif' }}>
                {universities.length === 1 ? 'Choose Your Subject' : 'Revision Modules Store'}
              </motion.h1>
              <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
                className="text-white/65 text-base sm:text-lg px-2 sm:px-0">
                {universities.length === 1
                  ? 'Select your degree programme to browse revision modules.'
                  : 'High-intensity revision modules — pick your university to get started.'}
              </motion.p>
            </>
          ) : (
            /* Deeper levels: subject-coloured hero with breadcrumb label */
            <>
              <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
                className="text-white/60 font-semibold text-xs sm:text-sm uppercase tracking-widest mb-4">
                {currentSubject?.label ?? 'UH'}
                {currentTrack ? ` · ${currentTrack.label}` : ''}
              </motion.p>
              <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
                className="text-3xl sm:text-4xl md:text-5xl font-bold text-white mb-4"
                style={{ fontFamily: 'Playfair Display, serif' }}>
                {level === 'tracks' ? 'Choose Your Track' : `${currentSubject?.label} — ${currentTrack?.label}`}
              </motion.h1>
              <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
                className="text-white/65 text-base sm:text-lg px-2 sm:px-0">
                {level === 'tracks'
                  ? 'Are you in the Foundation Programme or a first-year undergraduate?'
                  : currentTrack?.description ?? ''}
              </motion.p>
            </>
          )}
        </div>
        <svg className="absolute bottom-0 left-0 right-0" viewBox="0 0 1440 50" fill="none">
          <path d="M0 50L1440 50L1440 20C1200 45 960 55 720 40C480 25 240 10 0 30V50Z" fill="white" />
        </svg>
      </div>

      {/* ── Content ── */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">

        {/* Back + breadcrumb row */}
        {(backHref || crumbs.length > 1) && (
          <div className="flex items-center gap-2 mb-8 text-sm flex-wrap">
            {backHref && (
              <Link to={backHref}
                className="inline-flex items-center gap-1.5 text-gray-500 hover:text-primary transition-colors mr-2">
                <ArrowLeft className="w-4 h-4" />
                {level === 'modules' ? 'Back to tracks' : 'Back to subjects'}
              </Link>
            )}
            {crumbs.length > 1 && (
              <span className="flex items-center gap-1.5 text-xs text-gray-400">
                {crumbs.map((c, i) => (
                  <span key={i} className="flex items-center gap-1.5">
                    {i > 0 && <ChevronRight className="w-3 h-3" />}
                    {c.to ? (
                      <Link to={c.to} className="hover:text-primary transition-colors">{c.label}</Link>
                    ) : (
                      <span className="font-semibold text-gray-700">{c.label}</span>
                    )}
                  </span>
                ))}
              </span>
            )}
          </div>
        )}

        {/* ── LEVEL: subjects ── */}
        {level === 'subjects' && (
          <>
            {/* University chip bar — only when multiple universities exist */}
            {(loading || universities.length > 1) && (
              <div className="mb-8">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-widest mb-3 flex items-center gap-2">
                  <GraduationCap className="w-3.5 h-3.5 text-primary" />
                  Choose your university
                </p>
                <div className="flex items-center gap-3 overflow-x-auto pb-2 -mx-4 px-4 sm:mx-0 sm:px-0">
                  {loading ? (
                    [...Array(2)].map((_, i) => (
                      <div key={i} className="h-16 w-32 rounded-2xl bg-gray-100 animate-pulse flex-shrink-0" />
                    ))
                  ) : (
                    <>
                      <button
                        onClick={() => setActiveUni('all')}
                        className={`flex items-center gap-3 px-4 py-3 rounded-2xl border-2 transition-all flex-shrink-0 ${activeUni === 'all'
                          ? 'border-primary shadow-lg scale-[1.02] bg-primary text-white'
                          : 'border-gray-200 hover:border-primary/40 bg-white'
                        }`}
                      >
                        <Layers className={`w-5 h-5 ${activeUni === 'all' ? 'text-white' : 'text-primary'}`} />
                        <div className="text-left">
                          <p className={`text-xs font-mono uppercase tracking-widest ${activeUni === 'all' ? 'text-white/70' : 'text-gray-400'}`}>All</p>
                          <p className="text-sm font-semibold">{universities.length} universities</p>
                        </div>
                      </button>
                      {universities.map(uni => (
                        <UniversityChip
                          key={uni.id}
                          uni={uni}
                          isActive={activeUni === uni.id}
                          onClick={() => setActiveUni(uni.id)}
                          count={UH_SUBJECTS.length}
                        />
                      ))}
                    </>
                  )}
                </div>
              </div>
            )}

            {/* Subject cards */}
            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="rounded-3xl overflow-hidden bg-white shadow-md border border-gray-100 animate-pulse">
                    <div className="h-44 bg-gray-200" />
                    <div className="p-6 space-y-3">
                      <div className="h-5 bg-gray-200 rounded w-3/4" />
                      <div className="h-3 bg-gray-100 rounded w-full" />
                      <div className="h-3 bg-gray-100 rounded w-5/6" />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <motion.div
                key="subjects"
                variants={stagger}
                initial="hidden"
                animate="show"
                className="grid grid-cols-1 md:grid-cols-3 gap-6"
              >
                {subjectsForUni.length === 0 ? (
                  <motion.div variants={fadeUp} className="col-span-full py-20 text-center">
                    <EyeOff className="w-10 h-10 text-gray-300 mx-auto mb-4" />
                    <p className="text-gray-400 text-sm">No subjects available yet — check back soon.</p>
                  </motion.div>
                ) : (
                  subjectsForUni.map(subject => (
                    <SubjectCard
                      key={subject.id}
                      subject={subject}
                      uniId={effectiveUniId ?? universities[0]?.id ?? 'uh'}
                    />
                  ))
                )}
              </motion.div>
            )}
          </>
        )}

        {/* ── LEVEL: tracks ── */}
        {level === 'tracks' && currentSubject && (() => {
          const visibleTracks = currentSubject.tracks.filter(
            t => isTrackVisible(currentSubject.id, t.id)
          )

          // If no tracks are visible (incl. single-track subjects where the track is hidden)
          if (visibleTracks.length === 0) {
            return (
              <motion.div
                key="tracks-hidden"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="max-w-lg mx-auto text-center py-20"
              >
                <div className="w-20 h-20 rounded-3xl flex items-center justify-center mx-auto mb-6 text-4xl select-none"
                  style={{ background: `linear-gradient(135deg, ${currentSubject.gradientFrom}22, ${currentSubject.gradientTo}33)` }}>
                  🔜
                </div>
                <h2 className="text-2xl font-bold text-gray-900 mb-3" style={{ fontFamily: 'Playfair Display, serif' }}>
                  Not available yet
                </h2>
                <p className="text-gray-500 text-sm leading-relaxed mb-8">
                  <span className="font-semibold" style={{ color: currentSubject.gradientFrom }}>
                    {currentSubject.label}
                  </span>{' '}modules are coming soon — check back shortly or get notified on WhatsApp.
                </p>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                  <a href="https://wa.me/201223262295" target="_blank" rel="noopener noreferrer"
                    className="btn-accent">Notify me on WhatsApp</a>
                  <Link to="/store" className="btn-outline">Back to subjects</Link>
                </div>
              </motion.div>
            )
          }

          return (
            <motion.div
              key="tracks"
              variants={stagger}
              initial="hidden"
              animate="show"
              className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-2xl mx-auto"
            >
              {visibleTracks.map(track => (
                <TrackCard
                  key={track.id}
                  track={track}
                  subject={currentSubject}
                  uniId={uniParam}
                />
              ))}
            </motion.div>
          )
        })()}

        {/* ── LEVEL: modules ── */}
        {level === 'modules' && currentSubject && currentTrack && (() => {
          const levelKey = `${currentSubject.id}/${currentTrack.id}`
          const freeRevisions = ((freeRevisionMap ? freeRevisionMap[levelKey] : LEVEL_EXTRAS[levelKey]?.freeRevisions) || [])
            .filter(r => isRealLink(r.href))
          // A level with free revisions but nothing to buy yet shows only the free cards.
          const onlyFree = freeRevisions.length > 0 && !loading && !bundlesLoading
            && !search && filtered.length === 0 && bundles.length === 0
          return (
          <>
            {freeRevisions.length > 0 && (
              <div className={onlyFree ? 'max-w-3xl mx-auto' : ''}>
                {onlyFree && (
                  <p className="text-center text-gray-500 text-sm mb-6">
                    Free revisions for <span className="font-semibold text-gray-700">{currentSubject.label} · {currentTrack.label}</span>. Paid modules for this level are on the way.
                  </p>
                )}
                {freeRevisions.map(r => <FreeRevisionCard key={r.href} revision={r} />)}
              </div>
            )}

            {!onlyFree && (<>
            {/* Header row: Search bar & Tab navigation */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
              {/* Tabs */}
              <div className="flex items-center gap-1 bg-gray-100/90 p-1.5 rounded-2xl w-full sm:w-auto border border-gray-200/70 shadow-inner">
                <button
                  onClick={() => setActiveTab('individual')}
                  className={`flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-medium text-sm transition-all flex-1 sm:flex-initial ${
                    activeTab === 'individual'
                      ? 'bg-white text-gray-900 shadow-sm font-semibold'
                      : 'text-gray-500 hover:text-gray-900'
                  }`}
                >
                  <BookOpen className="w-4 h-4 text-primary" />
                  <span>Individual Tests</span>
                </button>
                <button
                  onClick={() => setActiveTab('bundles')}
                  className={`flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-medium text-sm transition-all flex-1 sm:flex-initial ${
                    activeTab === 'bundles'
                      ? 'bg-white text-gray-900 shadow-sm font-semibold'
                      : 'text-gray-500 hover:text-gray-900'
                  }`}
                >
                  <Package className="w-4 h-4 text-amber-500" />
                  <span>Bundle Deals</span>
                  {bundles.length > 0 && (
                    <span className="px-2 py-0.5 text-xs bg-amber-100 text-amber-800 rounded-full font-bold">
                      {bundles.length}
                    </span>
                  )}
                </button>
              </div>

              {/* Search bar */}
              <div className="flex items-center gap-3 w-full md:w-auto">
                <p className="text-sm text-gray-500 whitespace-nowrap hidden sm:block">
                  <span className="font-semibold text-gray-900">{filtered.length}</span>{' '}
                  module{filtered.length !== 1 ? 's' : ''} found
                </p>
                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    placeholder="Search modules, topics…"
                    className="w-full pl-9 pr-9 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 bg-white"
                  />
                  {search && (
                    <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Tab content panels */}
            <AnimatePresence mode="wait">
              {activeTab === 'individual' ? (
                <motion.div
                  key="tab-individual"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.2 }}
                >
                  {loading ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {[...Array(3)].map((_, i) => (
                        <div key={i} className="rounded-2xl overflow-hidden bg-white shadow-md border border-gray-100 animate-pulse">
                          <div className="h-44 bg-gray-200" />
                          <div className="p-6 space-y-3">
                            <div className="h-4 bg-gray-200 rounded w-3/4" />
                            <div className="h-3 bg-gray-100 rounded w-full" />
                            <div className="h-3 bg-gray-100 rounded w-5/6" />
                            <div className="h-10 bg-gray-200 rounded-xl mt-4" />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : filtered.length > 0 ? (
                    <motion.div key="modules" variants={stagger} initial="hidden" animate="show"
                      className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {filtered.map(course => (
                        <ModuleCard
                          key={course.id}
                          course={course}
                          university={currentUni}
                          cart={moduleCart}
                        />
                      ))}
                    </motion.div>
                  ) : (
                    /* Empty state for individual modules */
                    <motion.div key="empty" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                      <div className="rounded-3xl overflow-hidden" style={{ border: '1px solid #e2ecf9' }}>
                        <div className="h-2"
                          style={{ background: `linear-gradient(90deg, ${currentSubject.gradientFrom}, ${currentSubject.gradientTo})` }}
                        />
                        <div className="py-20 px-6 text-center bg-white">
                          <div className="text-7xl mb-6 select-none">🛠️</div>
                          <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-3"
                            style={{ fontFamily: 'Playfair Display, serif' }}>
                            Modules coming soon
                          </h2>
                          <p className="text-gray-500 text-lg mb-2">
                            <span className="font-semibold" style={{ color: currentSubject.gradientFrom }}>
                              {currentSubject.label}
                            </span>
                            {' '}—{' '}
                            <span className="font-semibold text-gray-700">{currentTrack.label}</span>
                          </p>
                          <p className="text-sm text-gray-400 max-w-sm mx-auto mb-8 leading-relaxed">
                            We're building this track right now. Reach out on WhatsApp to be notified when it launches.
                          </p>
                          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                            <a href="https://wa.me/201223262295" target="_blank" rel="noopener noreferrer"
                              className="btn-accent">
                              Notify me on WhatsApp
                            </a>
                            <Link to="/store" className="btn-outline">
                              Back to subjects
                            </Link>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </motion.div>
              ) : (
                <motion.div
                  key="tab-bundles"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.2 }}
                >
                  {bundlesLoading ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {[...Array(2)].map((_, i) => (
                        <div key={i} className="rounded-2xl p-6 bg-white shadow-md border border-gray-100 animate-pulse space-y-3">
                          <div className="h-5 bg-gray-200 rounded w-1/3" />
                          <div className="h-4 bg-gray-200 rounded w-3/4" />
                          <div className="h-3 bg-gray-100 rounded w-full" />
                          <div className="h-10 bg-gray-200 rounded-xl mt-4" />
                        </div>
                      ))}
                    </div>
                  ) : bundles.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {[...bundles].sort((a, b) => {
                          const FEATURED_IDS = new Set([
                            'd1000000-0000-0000-0000-00000000000b', // Eng IFP Sem 1 (Whole Modules)
                            'd1000000-0000-0000-0000-000000000005', // Pharma Sem 1 (Whole Modules)
                          ])
                          const aF = FEATURED_IDS.has(a.id) ? -1 : 0
                          const bF = FEATURED_IDS.has(b.id) ? -1 : 0
                          return aF - bF
                        }).map(bundle => {
                        const components = bundle.bundle_components || []
                        const componentsList = components
                          .map(comp => {
                            const courseTitle = comp.course?.title || ''
                            const itemTitle = comp.item?.title
                            return itemTitle ? `${courseTitle} (${itemTitle})` : courseTitle
                          })
                          .filter(Boolean)
                          .join(' + ')

                        const buyFormUrl = components
                          .find(c => c.course?.buy_form_url)?.course?.buy_form_url ?? null

                        // With the level's cart on, Add to cart takes the place of Buy.
                        const cartComponents = components
                          .filter(c => c.course?.slug)
                          .map(c => ({ courseSlug: c.course.slug, itemSlug: c.item_id ? (c.item?.slug ?? null) : null }))
                        const cartEntry = cartOn && cartComponents.length > 0 && bundleFits(cartLevel.map, bundle.id, cartComponents)
                          ? {
                              courseSlug: `bundle:${bundle.id}`, bundleId: bundle.id, components: cartComponents,
                              courseTitle: bundle.name, itemId: null, itemTitle: 'Bundle',
                              subject: bundle.subject, level: bundle.study_level, price: Number(bundle.price_egp || 0),
                            }
                          : null

                        const isLargeBundle = components.length >= 3

                        const listPrice = components.reduce((sum, comp) => {
                          if (comp.item_id && comp.item) {
                            return sum + Number(comp.item.price_egp || 0)
                          }
                          if (comp.course) {
                            return sum + Number(comp.course.bundle_price_egp || comp.course.price_egp || 0)
                          }
                          return sum
                        }, 0)

                        const realPrice = Number(bundle.price_egp || 0)
                        const savingsEgp = listPrice > realPrice ? listPrice - realPrice : 0
                        const discountPct = listPrice > 0 && savingsEgp > 0 ? Math.round((savingsEgp / listPrice) * 100) : 0

                        // ── Featured bundles → hero card ──
                        // Matched by stable UUID — immune to title edits in Supabase.
                        // d1000000-...000b = Eng IFP Semester 1 Bundle: Math 1 + Science 1 (Whole Modules)
                        // d1000000-...0005 = Pharma Semester 1 Bundle: Chemistry 1 + Biology 1 (Whole Modules)
                        const FEATURED_IDS = new Set([
                          'd1000000-0000-0000-0000-00000000000b',
                          'd1000000-0000-0000-0000-000000000005',
                        ])
                        const isFeatured = FEATURED_IDS.has(bundle.id)
                        if (isFeatured) {
                          return (
                            <FeaturedBundleCard
                              key={bundle.id}
                              bundle={bundle}
                              componentsList={componentsList}
                              buyFormUrl={buyFormUrl}
                              cartEntry={cartEntry}
                              listPrice={listPrice}
                              realPrice={realPrice}
                              savingsEgp={savingsEgp}
                              discountPct={discountPct}
                            />
                          )
                        }

                        // ── Regular bundle → plain card (unchanged) ──
                        return (
                          <div
                            key={bundle.id}
                            className={`rounded-2xl p-6 shadow-md flex flex-col justify-between hover:shadow-xl transition-all relative overflow-hidden ${
                              isLargeBundle
                                ? 'border-2 border-amber-400 bg-gradient-to-b from-amber-50/50 via-white to-white shadow-amber-500/10'
                                : 'border-2 border-blue-100 bg-white'
                            }`}
                          >
                            <div className={`absolute top-0 right-0 w-28 h-28 rounded-bl-full -z-0 opacity-40 pointer-events-none ${
                              isLargeBundle ? 'bg-amber-200' : 'bg-blue-100'
                            }`} />

                            <div className="relative z-10 mb-6">
                              <div className="flex items-center gap-2 mb-3 flex-wrap">
                                {isLargeBundle ? (
                                  <span className="inline-flex items-center gap-1 px-3 py-1 bg-gradient-to-r from-amber-500 to-orange-500 text-white font-bold text-xs rounded-full shadow-sm">
                                    🔥 Best Value
                                  </span>
                                ) : (
                                  <span className="inline-block px-3 py-1 bg-blue-50 text-blue-700 font-bold text-xs rounded-full">
                                    Bundle Deal
                                  </span>
                                )}
                                {discountPct > 0 && (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-emerald-100 text-emerald-800 font-bold text-xs rounded-full">
                                    Save {discountPct}%
                                  </span>
                                )}
                              </div>

                              <h3 className="text-xl font-bold text-gray-900 mb-2" style={{ fontFamily: 'Playfair Display, serif' }}>
                                {bundle.name}
                              </h3>
                              <p className="text-xs text-gray-500 leading-relaxed">
                                <span className="font-semibold text-gray-700">Includes:</span> {componentsList || 'Full module access'}
                              </p>
                            </div>

                            <div className="pt-4 border-t border-gray-100 flex items-center justify-between gap-4 mt-auto relative z-10">
                              <div>
                                {listPrice > realPrice && (
                                  <p className="text-xs text-gray-400 line-through font-medium leading-none mb-1">
                                    {listPrice.toLocaleString()} EGP
                                  </p>
                                )}
                                <p className="text-2xl font-bold text-gray-900 leading-none">
                                  {realPrice.toLocaleString()}
                                </p>
                                <p className="text-[10px] text-gray-400 uppercase tracking-widest flex items-center gap-1 mt-1">
                                  <Tag className="w-2.5 h-2.5" /> EGP
                                </p>
                              </div>

                              {cartEntry ? (
                                <CartToggle entry={cartEntry} compact />
                              ) : buyFormUrl ? (
                                <a
                                  href={buyFormUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white transition-all hover:scale-[1.03] shadow-md ${
                                    isLargeBundle
                                      ? 'bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700'
                                      : 'bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800'
                                  }`}
                                >
                                  <ShoppingCart className="w-4 h-4" /> Buy This Bundle
                                </a>
                              ) : (
                                <button
                                  disabled
                                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shadow opacity-50 cursor-not-allowed bg-gray-200 text-gray-500"
                                >
                                  <ShoppingCart className="w-4 h-4" /> Coming soon
                                </button>
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    /* Empty state for Bundle Deals tab */
                    <div className="rounded-3xl bg-white p-12 text-center border border-gray-100 shadow-md">
                      <div className="w-16 h-16 rounded-2xl bg-amber-50 text-amber-500 flex items-center justify-center mx-auto mb-4 text-3xl select-none">
                        📦
                      </div>
                      <h3 className="text-xl font-bold text-gray-900 mb-2" style={{ fontFamily: 'Playfair Display, serif' }}>
                        No bundles available yet for this track
                      </h3>
                      <p className="text-gray-500 text-sm max-w-md mx-auto leading-relaxed mb-6">
                        We haven't listed bundled packages for this track yet. You can purchase individual modules under the Individual Tests tab or check back soon!
                      </p>
                      <button
                        onClick={() => setActiveTab('individual')}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm bg-primary text-white hover:bg-primary/90 transition-all shadow-md"
                      >
                        <BookOpen className="w-4 h-4" /> Browse Individual Tests
                      </button>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
            </>)}
          </>
          )
        })()}

      </div>

      {/* ── WhatsApp group popup (modules level only) ── */}
      {/* Shown only when the level has a group link (set in the admin portal). */}
      {currentSubject && currentTrack && visibilityReady && waGroupUrlMap[`${subjectParam}/${trackParam}`] && (
        <WhatsAppGroupPopup
          isOpen={waPopupOpen}
          onClose={handleWaClose}
          subjectName={currentSubject.label}
          trackName={currentTrack.label}
          whatsappUrl={waGroupUrlMap[`${subjectParam}/${trackParam}`] ?? null}
        />
      )}
    </div>
  )
}
