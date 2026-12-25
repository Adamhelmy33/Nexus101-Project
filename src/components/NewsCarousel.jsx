import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, ChevronLeft, ChevronRight, Cog, HeartPulse, FlaskConical, Megaphone } from 'lucide-react'
import { audienceOf, isInternal, newsOpened, pictureOf } from '../lib/news'

const ICONS = { engineering: Cog, physiotherapy: HeartPulse, pharmacy: FlaskConical }

/* A link to a page here or on another site. Visitors without an account are
   sent to sign up first and land back on this same page (ProtectedRoute). */
export function NewsLink({ item, children, ...rest }) {
  const onClick = () => newsOpened(item)
  return isInternal(item.href)
    ? <Link to={item.href} onClick={onClick} {...rest}>{children}</Link>
    : <a href={item.href} target="_blank" rel="noopener noreferrer" onClick={onClick} {...rest}>{children}</a>
}

/* The thin line at the very top of the home page: the first item only. */
export function NewsBar({ item }) {
  if (!item) return null
  return (
    <NewsLink item={item}
      className="flex items-center justify-center gap-3 px-4 py-2.5 min-h-[44px] text-sm font-semibold hover:brightness-105 transition"
      style={{ background: '#f0a500', color: '#0a1628' }}>
      <span className="relative flex w-2.5 h-2.5 shrink-0" aria-hidden="true">
        <span className="absolute inset-0 rounded-full animate-ping motion-reduce:animate-none" style={{ background: '#0a1628', opacity: 0.5 }} />
        <span className="relative w-2.5 h-2.5 rounded-full" style={{ background: '#0a1628' }} />
      </span>
      <span>{item.title}</span>
      <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
    </NewsLink>
  )
}

function Picture({ item, still }) {
  const src = pictureOf(item)
  const [bad, setBad] = useState(false)
  const Icon = ICONS[item.subject] || Megaphone
  return (
    <div className="relative aspect-video overflow-hidden" style={{ background: 'linear-gradient(135deg, #0a1628, #0047AB)' }}>
      {src && !bad
        ? <img src={src} alt="" onError={() => setBad(true)} draggable="false"
            className={`absolute inset-0 w-full h-full object-cover ${still ? '' : 'news-drift'}`} />
        : <Icon className="absolute inset-0 m-auto w-20 h-20 text-white/80" strokeWidth={1.25} aria-hidden="true" />}
    </div>
  )
}

export default function NewsCarousel({ items }) {
  const track = useRef(null)
  const [at, setAt] = useState(0)
  const still = useReducedMotion()
  const many = items.length > 1

  const go = (i) => {
    const el = track.current
    if (!el) return
    const n = (i + items.length) % items.length
    el.scrollTo({ left: n * el.clientWidth, behavior: still ? 'auto' : 'smooth' })
  }

  // Turn the page by itself until the visitor takes over.
  const [touched, setTouched] = useState(false)
  useEffect(() => {
    if (!many || still || touched) return
    const id = setInterval(() => { if (document.visibilityState === 'visible') go(at + 1) }, 6000)
    return () => clearInterval(id)
  })

  return (
    <motion.div initial={still ? false : { opacity: 0, y: 24, rotate: 1.5 }} animate={{ opacity: 1, y: 0, rotate: 0 }}
      transition={{ delay: 0.15, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}>
      <div ref={track} role="region" aria-label="Latest news" tabIndex={many ? 0 : -1}
        onScroll={e => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        onPointerDown={() => setTouched(true)} onFocus={() => setTouched(true)}
        onKeyDown={e => { if (e.key === 'ArrowRight') go(at + 1); if (e.key === 'ArrowLeft') go(at - 1) }}
        className="news-track flex overflow-x-auto snap-x snap-mandatory rounded-3xl bg-white shadow-2xl">
        {items.map(item => (
          <article key={item.id} className="snap-start shrink-0 basis-full min-w-0 flex flex-col text-left">
            <Picture item={item} still={still} />
            <div className="p-5 sm:p-7 flex flex-col items-start flex-1">
              {audienceOf(item) && (
                <span className="text-sm font-semibold text-primary rounded-lg px-2.5 py-1 mb-3" style={{ background: '#eef4ff' }}>{audienceOf(item)}</span>
              )}
              <h2 className="text-2xl font-bold text-gray-900 mb-2 text-balance" style={{ lineHeight: 1.2 }}>{item.title}</h2>
              {item.body && <p className="text-gray-600 mb-5 leading-relaxed">{item.body}</p>}
              <NewsLink item={item} className="btn-accent text-base mt-auto">
                {item.button_label} <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </NewsLink>
            </div>
          </article>
        ))}
      </div>
      {many && (
        <div className="flex items-center justify-center gap-2 mt-3">
          <button type="button" onClick={() => { setTouched(true); go(at - 1) }} aria-label="Previous news" className="w-11 h-11 flex items-center justify-center text-white/80 hover:text-white">
            <ChevronLeft className="w-5 h-5" />
          </button>
          {items.map((n, i) => <span key={n.id} className="h-2 rounded-full transition-all duration-300" style={{ width: i === at ? 24 : 8, background: i === at ? '#f0a500' : 'rgba(255,255,255,0.35)' }} />)}
          <button type="button" onClick={() => { setTouched(true); go(at + 1) }} aria-label="Next news" className="w-11 h-11 flex items-center justify-center text-white/80 hover:text-white">
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      )}
    </motion.div>
  )
}
