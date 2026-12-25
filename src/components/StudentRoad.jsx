import { useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'

/* Scrolling walks the student from "I'll start tomorrow" to the exam. */
const STEPS = [
  { title: 'Exam season is coming', text: 'It always looks far away until it isn’t.', says: 'هبدأ مذاكرة بكرة إن شاء الله…' },
  { title: 'Make your account', text: 'One minute. The site remembers your major and shows only what’s yours.', says: 'طب أفتح فيديو واحد بس' },
  { title: 'Watch, pause, ask', text: 'Recorded revisions you can replay, and an instructor on WhatsApp when you’re stuck.', says: 'استنى… أنا فاهم!' },
  { title: 'Walk in calm', text: 'You’ve seen the ideas, solved the papers and asked your questions.', says: 'الامتحان فين؟ هاتوه!' },
]
const FACES = [
  '<circle cx="48" cy="62" r="6" fill="#14213a"/><circle cx="78" cy="62" r="6" fill="#14213a"/><path d="M37 54l15-8M89 54l-15-8" stroke="#14213a" stroke-width="5" stroke-linecap="round"/><path d="M50 88q13-12 26 0" fill="none" stroke="#14213a" stroke-width="5" stroke-linecap="round"/><path d="M100 40q8 12 0 16-8-4 0-16z" fill="#54c1ff"/>',
  '<circle cx="48" cy="62" r="7" fill="#14213a"/><circle cx="78" cy="62" r="7" fill="#14213a"/><path d="M52 86h22" stroke="#14213a" stroke-width="5" stroke-linecap="round"/>',
  '<circle cx="48" cy="60" r="11" fill="#fff"/><circle cx="78" cy="60" r="11" fill="#fff"/><circle cx="50" cy="60" r="6" fill="#14213a"/><circle cx="80" cy="60" r="6" fill="#14213a"/><ellipse cx="63" cy="88" rx="9" ry="8" fill="#14213a"/>',
  '<path d="M32 54h62v6q-2 14-15 14-11 0-14-14h-4q-3 14-14 14-13 0-15-14z" fill="#14213a"/><path d="M48 84q15 16 30-2" fill="none" stroke="#14213a" stroke-width="5" stroke-linecap="round"/>',
]
const STOPS = [0.12, 0.38, 0.64, 0.88]
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

export default function StudentRoad() {
  const section = useRef(null), stage = useRef(null), kid = useRef(null), legs = useRef([])
  const line = useRef(null), day = useRef(null), dawn = useRef(null)
  const [road, setRoad] = useState({ d: '', pins: [] })
  const [step, setStep] = useState(0)
  const still = useReducedMotion()

  // Draw the road to the size of the screen.
  useEffect(() => {
    const draw = () => {
      if (!stage.current) return
      const W = stage.current.clientWidth, H = stage.current.clientHeight
      if (!W) return
      const y = f => H * (0.86 - 0.2 * f) - Math.sin(f * Math.PI * 3) * H * 0.045
      let d = ''
      for (let i = 0; i <= 50; i++) d += (i ? 'L' : 'M') + (W * (-0.02 + 1.04 * i / 50)).toFixed(1) + ' ' + y(i / 50).toFixed(1)
      line.current.setAttribute('d', d)
      const len = line.current.getTotalLength()
      setRoad({ d, pins: STOPS.map(f => { const p = line.current.getPointAtLength(len * f); return [p.x, p.y] }) })
    }
    const ro = new ResizeObserver(draw)
    ro.observe(stage.current)
    draw()
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    if (!road.d) return
    let tick = 0
    const place = () => {
      tick = 0
      if (!section.current) return
      const box = section.current.getBoundingClientRect()
      const H = stage.current.clientHeight, W = stage.current.clientWidth
      if (box.top > innerHeight || box.bottom < 0) return
      const p = clamp((stage.current.offsetTop) / Math.max(1, section.current.offsetHeight - H), 0, 1)
      const len = line.current.getTotalLength(), f = 0.12 + 0.76 * p
      const at = line.current.getPointAtLength(len * f), w = kid.current.offsetWidth
      const walk = still ? 0 : p * 60
      line.current.style.strokeDasharray = len
      line.current.style.strokeDashoffset = len * (1 - f)
      const edge = Math.max(w * 0.62, 116), x = clamp(at.x, edge, W - edge)
      kid.current.style.transform = `translate(${x - w / 2}px, ${at.y - w * 1.1 - Math.abs(Math.sin(walk)) * 10}px) rotate(${Math.sin(walk) * 5}deg)`
      legs.current[0].setAttribute('d', `M48 108l${Math.sin(walk) * 12} 22`)
      legs.current[1].setAttribute('d', `M72 108l${-Math.sin(walk) * 12} 22`)
      day.current.style.opacity = clamp(p * 1.7, 0, 1)
      dawn.current.style.opacity = clamp((p - 0.78) * 12, 0, 1)
      setStep(p < 0.22 ? 0 : p < 0.5 ? 1 : p < 0.78 ? 2 : 3)
    }
    const onScroll = () => { if (!tick) tick = requestAnimationFrame(place) }
    addEventListener('scroll', onScroll, { passive: true })
    place()
    return () => { removeEventListener('scroll', onScroll); cancelAnimationFrame(tick) }
  }, [road, still])

  const now = STEPS[step]
  return (
    <section ref={section} className="relative" style={{ height: '300vh', background: '#0a1628' }} aria-label="How it goes, from starting late to walking in calm">
      <div ref={stage} className="sticky top-0 h-screen overflow-hidden" style={{ height: '100svh' }}>
        <div ref={day} className="absolute inset-0 opacity-0" style={{ background: 'linear-gradient(#0047ab, #3f8be0)' }} />
        <div ref={dawn} className="absolute inset-0 opacity-0" style={{ background: 'linear-gradient(#cfe8ff, #ffe3ad)' }} />
        <svg className="absolute inset-0 w-full h-full" fill="none" strokeWidth="14" strokeLinecap="round" aria-hidden="true">
          <path d={road.d} stroke="#ffffff33" />
          <path ref={line} stroke="#fff" />
          {road.pins.map(([x, y]) => <circle key={x} cx={x} cy={y} r="13" fill="#f0a500" stroke="#fff" strokeWidth="5" />)}
        </svg>
        <div className="absolute inset-x-5 sm:inset-x-[6vw] top-24 sm:top-28 max-w-xl z-10 transition-colors duration-300" style={{ color: step === 3 ? '#0a1628' : '#fff' }}>
          <motion.div key={step} initial={still ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
            <h2 className="font-bold mb-3" style={{ fontFamily: 'Playfair Display, serif', fontSize: 'clamp(2rem, 5vw, 3.4rem)', lineHeight: 1.1 }}>{now.title}</h2>
            <p className="text-lg leading-relaxed">{now.text}</p>
          </motion.div>
        </div>
        <div ref={kid} className="absolute left-0 top-0 z-10 will-change-transform" style={{ width: 'clamp(96px, 13vw, 140px)' }}>
          <div className="absolute left-1/2 -translate-x-1/2 w-max max-w-[210px]" style={{ bottom: '102%' }}>
            <motion.p key={step} dir="rtl" lang="ar" initial={still ? false : { scale: 0.6 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 16 }}
              className="bg-white text-center font-bold rounded-2xl px-3.5 py-2 text-[17px] leading-snug" style={{ color: '#14213a' }}>{now.says}</motion.p>
            <span className="block mx-auto w-0 h-0" style={{ border: '9px solid transparent', borderTopColor: '#fff', borderBottom: 0 }} />
          </div>
          <svg viewBox="0 0 120 140" className="block w-full overflow-visible" aria-hidden="true">
            <g stroke="#14213a" strokeWidth="8" strokeLinecap="round">
              <path ref={el => { legs.current[0] = el }} d="M48 108v22" />
              <path ref={el => { legs.current[1] = el }} d="M72 108v22" />
            </g>
            <path d="M18 56q-14 30 6 48l14-4V50z" fill="#d6452b" />
            <ellipse cx="62" cy="68" rx="42" ry="44" fill="#ffd36b" />
            <path d="M62 112c23 0 42-20 42-44 0-9-2-17-7-24 2 40-26 58-60 56 7 8 16 12 25 12z" fill="#eea62c" />
            <g dangerouslySetInnerHTML={{ __html: FACES[step] }} />
            {step === 3 && (
              <motion.g initial={still ? false : { y: -60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 14 }}>
                <path d="M62 4l48 18-48 18-48-18z" fill="#14213a" />
                <path d="M36 32v14q26 14 52 0V32L62 42z" fill="#0d2552" />
                <path d="M104 24v24" stroke="#d6452b" strokeWidth="4" />
                <circle cx="104" cy="50" r="5" fill="#d6452b" />
              </motion.g>
            )}
          </svg>
        </div>
      </div>
    </section>
  )
}
