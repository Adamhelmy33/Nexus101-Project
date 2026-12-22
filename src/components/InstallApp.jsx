import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Download, X } from 'lucide-react'
import { installApp, useCanInstall, isIOS, isInAppBrowser, OPEN_INSTALL_EVENT } from '../lib/pwa'

const DISMISS_KEY = 'nexus-install-dismissed'
const DISMISS_DAYS = 14

function recentlyDismissed() {
  try { return Date.now() - Number(localStorage.getItem(DISMISS_KEY) || 0) < DISMISS_DAYS * 864e5 } catch { return false }
}

function steps() {
  if (isInAppBrowser) {
    return [
      'Open the menu (•••) at the top of this screen.',
      `Choose "Open in ${isIOS ? 'Safari' : 'Chrome'}" or "Open in browser".`,
      'Tap Install there.',
    ]
  }
  if (isIOS) {
    return [
      'Tap the Share button (a square with an arrow). On some iPhones it is inside the ••• menu.',
      'Scroll down and tap "Add to Home Screen".',
      'Tap Add, open Nexus 101 from your Home Screen, and sign in once.',
    ]
  }
  return [
    'Open your browser menu (⋮).',
    'Tap "Install app" or "Add to Home screen".',
    'Confirm, then open Nexus 101 from your apps.',
  ]
}

/* Small install card on the phone home page, plus the sheet with manual
   steps. The mobile menu's Install app link opens the same sheet. */
export default function InstallApp() {
  const canInstall = useCanInstall()
  const { pathname } = useLocation()
  const [card, setCard] = useState(false)
  const [sheet, setSheet] = useState(false)

  useEffect(() => {
    if (recentlyDismissed()) return
    const t = setTimeout(() => setCard(true), 4000)
    return () => clearTimeout(t)
  }, [])

  useEffect(() => {
    const onOpen = () => setSheet(true)
    window.addEventListener(OPEN_INSTALL_EVENT, onOpen)
    return () => window.removeEventListener(OPEN_INSTALL_EVENT, onOpen)
  }, [])

  useEffect(() => {
    if (!sheet) return
    const onKey = (e) => { if (e.key === 'Escape') setSheet(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [sheet])

  if (!canInstall) return null

  const dismiss = () => {
    setCard(false)
    try { localStorage.setItem(DISMISS_KEY, String(Date.now())) } catch { /* private mode */ }
  }

  return (
    <>
      {card && !sheet && pathname === '/' && (
        <div className="md:hidden fixed bottom-4 left-4 right-4 z-[55] flex items-center gap-3 p-3 rounded-2xl bg-white shadow-2xl border border-blue-100"
          role="region" aria-label="Install the Nexus 101 app">
          <img src="/icons/icon-192.png" alt="" className="w-12 h-12 rounded-xl flex-shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-gray-900">Nexus 101 app</p>
            <p className="text-xs text-gray-500">Free, no app store needed</p>
          </div>
          <button type="button" onClick={() => { dismiss(); installApp() }}
            className="px-4 py-2.5 rounded-xl text-sm font-bold flex-shrink-0" style={{ background: '#f0a500', color: '#0a1628' }}>
            Install
          </button>
          <button type="button" onClick={dismiss} aria-label="Not now" className="p-2 -mr-1 text-gray-500 flex-shrink-0">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {sheet && (
        <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/50" onClick={() => setSheet(false)}
          role="dialog" aria-modal="true" aria-label="How to install the app">
          <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-6 pb-8" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-3 mb-5">
              <img src="/icons/icon-192.png" alt="" className="w-12 h-12 rounded-xl" />
              <h2 className="flex-1 text-xl font-bold text-gray-900">Install Nexus 101</h2>
              <button type="button" onClick={() => setSheet(false)} aria-label="Close" className="p-2 text-gray-500"><X className="w-5 h-5" /></button>
            </div>
            <ol className="space-y-4">
              {steps().map((s, i) => (
                <li key={s} className="flex gap-3 text-sm text-gray-700 leading-relaxed">
                  <span className="w-6 h-6 rounded-full bg-primary text-white text-xs font-bold flex items-center justify-center flex-shrink-0">{i + 1}</span>
                  <span>{s}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </>
  )
}

/* Row for the mobile menu; hidden once the app is installed. */
export function InstallMenuItem({ onSelect }) {
  if (!useCanInstall()) return null
  return (
    <button type="button" onClick={() => { onSelect?.(); installApp() }}
      className="flex items-center gap-2 px-4 py-3 rounded-xl text-sm font-medium text-gray-700 hover:bg-primary/10 hover:text-primary">
      <Download className="w-4 h-4" /> Install app
    </button>
  )
}
