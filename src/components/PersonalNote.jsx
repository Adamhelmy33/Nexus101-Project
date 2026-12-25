import { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../lib/supabase'

const PINKS = ['#ff5c8a', '#ff8fab', '#ffc2d1', '#ffffff', '#f0a500']
const HEART = 'M12 21S3 15.2 3 9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 6.200-9 12-9 12z'
const CSS = `
.note-rise{position:absolute;bottom:0;opacity:0;animation:note-rise linear infinite}
.note-beat{animation:note-beat 1.9s ease-in-out infinite}
.note-burst{position:absolute;animation:note-burst 1.1s ease-out forwards}
@keyframes note-rise{0%{transform:translate(0,40px);opacity:0}20%,75%{opacity:.85}50%{transform:translate(var(--sway),-110px)}100%{transform:translate(0,-260px);opacity:0}}
@keyframes note-beat{0%,30%,60%,100%{transform:scale(1)}15%{transform:scale(1.2)}45%{transform:scale(1.13)}}
@keyframes note-burst{from{transform:scale(.4)}to{transform:translate(var(--x),var(--y)) scale(1.2);opacity:0}}
@media (prefers-reduced-motion:reduce){.note-beat{animation:none}}`
const Heart = ({ size, color, ...p }) => <svg width={size} height={size} viewBox="0 0 24 24" fill={color} aria-hidden="true" {...p}><path d={HEART} /></svg>

const RISING = Array.from({ length: 14 }, (_, i) => ({
  left: `${(i * 37 + 5) % 96}%`, size: 12 + (i * 7) % 16, color: PINKS[i % 5], delay: (i * 0.7) % 5, time: 5 + (i * 3) % 4, sway: i % 2 ? 14 : -14,
}))

/* A note written for one account (personal_notes). Everyone else gets nothing:
   the database only gives an account its own note. Tapping it bursts hearts. */
export default function PersonalNote() {
  const { user } = useAuth()
  const still = useReducedMotion()
  const [note, setNote] = useState(null)
  const [bursts, setBursts] = useState([])

  useEffect(() => {
    setNote(null)
    if (!user?.id) return
    let alive = true
    supabase.from('personal_notes').select('user_id, body').eq('user_id', user.id).maybeSingle()
      .then(({ data }) => { if (alive && data?.user_id === user.id) setNote(data.body) }, () => {})
    return () => { alive = false }
  }, [user?.id])

  if (!note) return null
  const burst = () => {
    if (still) return
    const id = Date.now() + Math.random()
    setBursts(b => [...b.slice(-3), id])
    setTimeout(() => setBursts(b => b.filter(x => x !== id)), 1300)
  }

  return (
    <motion.button type="button" onClick={burst}
      initial={still ? false : { opacity: 0, scale: 0.92, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 160, damping: 16 }}
      className="relative block w-full max-w-2xl mx-auto mt-6 px-6 py-8 sm:py-10 rounded-3xl text-center cursor-pointer"
      style={{ background: 'linear-gradient(135deg, #7a1238 0%, #c22557 55%, #ff5c8a 100%)', boxShadow: '0 18px 50px rgba(230,57,101,0.4)' }}>
      <style>{CSS}</style>
      <span className="absolute inset-0 overflow-hidden rounded-3xl pointer-events-none" aria-hidden="true">
        {!still && RISING.map((h, i) => (
          <span key={i} className="note-rise" style={{ left: h.left, '--sway': `${h.sway}px`, animationDelay: `${h.delay}s`, animationDuration: `${h.time}s` }}>
            <Heart size={h.size} color={h.color} />
          </span>
        ))}
      </span>
      <span className="relative inline-block mb-3 note-beat">
        <Heart size={52} color="#ffffff" />
      </span>
      <span className="relative block text-white font-bold text-balance" style={{ fontFamily: 'Playfair Display, serif', fontSize: 'clamp(1.7rem, 6vw, 2.8rem)', lineHeight: 1.15 }}>{note}</span>
      {bursts.map(id => (
        <span key={id} className="absolute left-1/2 top-1/3 pointer-events-none" aria-hidden="true">
          {Array.from({ length: 16 }, (_, i) => {
            const a = (i / 16) * Math.PI * 2, r = 90 + (i % 3) * 35
            return (
              <span key={i} className="note-burst" style={{ '--x': `${Math.cos(a) * r}px`, '--y': `${Math.sin(a) * r}px` }}>
                <Heart size={20} color={PINKS[i % 5]} />
              </span>
            )
          })}
        </span>
      ))}
    </motion.button>
  )
}
