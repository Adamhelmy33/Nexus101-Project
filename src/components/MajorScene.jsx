import { useEffect, useRef } from 'react'
import { startScene } from '../lib/scenes'

/* A major's moving picture, filling its parent (which needs position: relative).
   With `tapOn` (a ref), a tap anywhere empty in that element sets it off. */
export default function MajorScene({ major, tapOn, className = '' }) {
  const ref = useRef(null)
  useEffect(() => {
    const canvas = ref.current
    const scene = startScene(canvas, major)
    const host = tapOn?.current
    const onTap = (e) => {
      if (e.target.closest('a, button, article, input')) return
      const box = canvas.getBoundingClientRect()
      scene.tap(e.clientX - box.left, e.clientY - box.top)
    }
    host?.addEventListener('pointerdown', onTap)
    return () => { host?.removeEventListener('pointerdown', onTap); scene.stop() }
  }, [major, tapOn])
  return <canvas ref={ref} aria-hidden="true" className={`absolute inset-0 w-full h-full pointer-events-none ${className}`} />
}
