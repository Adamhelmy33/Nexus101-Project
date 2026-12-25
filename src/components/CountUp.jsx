import { useEffect, useRef } from 'react'
import { animate, useInView, useReducedMotion } from 'framer-motion'

/* Counts up to the first number in `text` when it comes into view: "80%", "4.7 ★".
   "1 in 3" and the like stay as they are. */
export default function CountUp({ text }) {
  const ref = useRef(null)
  const seen = useInView(ref, { once: true, margin: '-60px' })
  const still = useReducedMotion()
  useEffect(() => {
    const m = /^(\d+)(\.\d+)?(\D*)$/.exec(text)
    if (!seen || still || !m) return
    const digits = m[2] ? m[2].length - 1 : 0
    const run = animate(0, Number(m[1] + (m[2] || '')), {
      duration: 1.1, ease: 'easeOut',
      onUpdate: v => { if (ref.current) ref.current.textContent = v.toFixed(digits) + m[3] },
    })
    return () => { run.stop(); if (ref.current) ref.current.textContent = text }
  }, [seen, still, text])
  return <span ref={ref}>{text}</span>
}
