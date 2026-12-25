import { useRef } from 'react'
import MajorScene from './MajorScene'
import { useAuth } from '../contexts/AuthContext'

const KNOWN = ['engineering', 'physiotherapy', 'pharmacy']

/* The moving picture behind a dark page heading, under a shade that keeps the
   words readable. Without `major` it shows the student's own. */
export function PageScene({ major, tapOn, cheer, shade = 'linear-gradient(90deg, rgba(10,22,40,0.86) 25%, rgba(10,22,40,0.3))' }) {
  const { user } = useAuth()
  const m = [major, user?.majorSubject].find(x => KNOWN.includes(x)) || 'engineering'
  return (<>
    <MajorScene major={m} tapOn={tapOn} cheer={cheer} />
    <div className="absolute inset-0 pointer-events-none" style={{ background: shade }} />
  </>)
}

/* A full-width dark heading with the moving picture in it. */
export default function PageHead({ major, cheer, width = 'max-w-3xl', className = 'pt-28 pb-10', children }) {
  const ref = useRef(null)
  return (
    <div ref={ref} className={`relative overflow-hidden ${className}`} style={{ background: 'linear-gradient(160deg, #0a1628, #0d2552)' }}>
      <PageScene major={major} tapOn={ref} cheer={cheer} />
      <div className={`relative ${width} mx-auto px-4 sm:px-6`}>{children}</div>
    </div>
  )
}
