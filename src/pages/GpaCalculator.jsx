import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import PageHead from '../components/PageScene'
import { calculatorHash } from '../data/programmes'

/*
 * Free GPA calculator page (logged-in students only, see App.jsx).
 *
 * The calculator itself is the self-contained file src/tools/nexus-gpa-calculator.html.
 * It is bundled with this page (not served as a public file, so it can't be opened
 * without logging in) and shown in a same-site frame made from it, so it keeps
 * working exactly as built (it saves marks in the browser under the key "nexus-gpa-v2").
 *
 * Which programme it opens on:
 *   1. a link like /gpa-calculator#physiotherapy/l5 wins;
 *   2. otherwise, if the student has never picked a programme in the calculator,
 *      the major and year they chose at sign-up are used (older accounts only have
 *      a Nexus track, matched with PROFILE_TO_PROGRAMME below);
 *   3. otherwise the calculator opens on whatever the student last used (or the picker).
 */
// Loaded only when this page opens; turned into a same-site blob address once.
let calcUrlPromise = null
function loadCalculatorUrl() {
  if (!calcUrlPromise) {
    calcUrlPromise = import('../tools/nexus-gpa-calculator.html?raw')
      .then(m => URL.createObjectURL(new Blob([m.default], { type: 'text/html' })))
      .catch(err => { calcUrlPromise = null; throw err })
  }
  return calcUrlPromise
}

// Sign-up major ("subject/level") → calculator hash ("programme/level").
// Engineering Level 4 is left out on purpose: it could be EEE or MEM, so the student picks.
// Engineering IFP is the same IFP year for every engineering programme, so EEE is used.
const PROFILE_TO_PROGRAMME = {
  'engineering/ifp':       'eee/ifp',
  'physiotherapy/ifp':     'physiotherapy/ifp',
  'physiotherapy/level-4': 'physiotherapy/l4',
  'physiotherapy/level-5': 'physiotherapy/l5',
  'pharmacy/ifp':          'mpharm/ifp',
}

function hasSavedSelection() {
  try {
    const saved = JSON.parse(localStorage.getItem('nexus-gpa-v2') || '{}')
    return Boolean(saved && saved.cur)
  } catch {
    return false
  }
}

export default function GpaCalculator() {
  const { user } = useAuth()
  const location = useLocation()
  const frameRef = useRef(null)
  const [src, setSrc] = useState(null)
  const [height, setHeight] = useState(900)
  const [failed, setFailed] = useState(false)

  // Work out the starting hash once.
  useEffect(() => {
    let cancelled = false
    const urlHash = location.hash ? location.hash.slice(1) : ''

    async function pick() {
      if (urlHash) return urlHash
      if (hasSavedSelection() || !user?.id) return ''
      try {
        const { data } = await supabase
          .from('profiles')
          .select('major_subject, major_study_level, programme, programme_level')
          .eq('id', user.id)
          .maybeSingle()
        const exact = calculatorHash(data?.programme, data?.programme_level)
        if (exact) return exact
        const key = data?.major_subject && data?.major_study_level
          ? `${data.major_subject}/${data.major_study_level}`
          : ''
        return PROFILE_TO_PROGRAMME[key] || ''
      } catch {
        return ''
      }
    }

    Promise.all([pick(), loadCalculatorUrl()]).then(([hash, base]) => {
      if (!cancelled) setSrc(hash ? `${base}#${hash}` : base)
    }).catch(() => {
      if (!cancelled) setFailed(true)
    })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id])

  // Grow the frame to fit the calculator so the page scrolls as one.
  useEffect(() => {
    const frame = frameRef.current
    if (!frame || !src) return
    let observer
    const fit = () => {
      try {
        const doc = frame.contentDocument
        if (!doc?.documentElement) return
        const h = Math.max(doc.documentElement.scrollHeight, doc.body?.scrollHeight || 0)
        if (h > 0) setHeight(h)
      } catch { /* not same-origin: keep the default height */ }
    }
    const onLoad = () => {
      fit()
      try {
        observer = new ResizeObserver(fit)
        observer.observe(frame.contentDocument.documentElement)
        if (frame.contentDocument.body) observer.observe(frame.contentDocument.body)
      } catch { /* ignore */ }
    }
    frame.addEventListener('load', onLoad)
    return () => {
      frame.removeEventListener('load', onLoad)
      observer?.disconnect()
    }
  }, [src])

  return (
    <div className="bg-white min-h-screen">
      <PageHead className="pt-24 pb-5" width="max-w-6xl">
        <p className="text-white text-xl sm:text-2xl font-bold" style={{ fontFamily: 'Playfair Display, serif' }}>Know your GPA before the results do</p>
      </PageHead>
      {src ? (
        <iframe
          ref={frameRef}
          src={src}
          title="Nexus 101 GPA calculator"
          className="w-full block border-0"
          style={{ height }}
        />
      ) : failed ? (
        <div className="min-h-[60vh] flex items-center justify-center px-6 text-center text-gray-600">
          The calculator didn't load. Please refresh the page.
        </div>
      ) : (
        <div className="min-h-[60vh] flex items-center justify-center">
          <div className="w-10 h-10 border-4 border-blue-200 border-t-primary rounded-full animate-spin" />
        </div>
      )}
    </div>
  )
}
