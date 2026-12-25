import { useEffect, useRef } from 'react'
import { startScene } from '../lib/scenes'

/* A major's moving picture, filling its parent (which needs position: relative).
   With `tapOn` (a ref), a tap anywhere empty in that element sets it off.
   `cheer` sets it off by itself a few times, for good news. */
export default function MajorScene({ major, tapOn, cheer = false, className = '' }) {
  const ref = useRef(null)
  useEffect(() => {
    const canvas = ref.current
    const scene = startScene(canvas, major)
    const host = tapOn?.current
    const onTap = (e) => {
      if (e.target.closest('a, button, article, input, form, [data-still]')) return
      const box = canvas.getBoundingClientRect()
      scene.tap(e.clientX - box.left, e.clientY - box.top)
    }
    host?.addEventListener('pointerdown', onTap)
    const pops = cheer ? [0.75, 0.45, 0.9, 0.6].map((x, i) => setTimeout(() => scene.tap(canvas.clientWidth * x, canvas.clientHeight * (0.35 + 0.1 * i)), 350 + i * 420)) : []
    return () => { pops.forEach(clearTimeout); host?.removeEventListener('pointerdown', onTap); scene.stop() }
  }, [major, tapOn, cheer])
  return <canvas ref={ref} aria-hidden="true" className={`absolute inset-0 w-full h-full pointer-events-none ${className}`} />
}
