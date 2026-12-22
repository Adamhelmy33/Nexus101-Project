/* Install-as-app support. Chrome fires beforeinstallprompt once, early in the
   page load, so it is caught here (imported by main.jsx) and kept for the
   Install buttons. iPhones have no such prompt; they get written steps. */
import { useSyncExternalStore } from 'react'

export const OPEN_INSTALL_EVENT = 'nexus-open-install'

let promptEvent = null
let installed = false
const listeners = new Set()
const notify = () => listeners.forEach((fn) => fn())

export function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true
}

const ua = navigator.userAgent
export const isIOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
export const isAndroid = /Android/.test(ua)
/* Instagram, Facebook and similar open links in their own browser, which cannot install. */
export const isInAppBrowser = /Instagram|FBAN|FBAV|FB_IAB|LinkedInApp|TikTok|musical_ly|; wv\)/.test(ua)

export function setupPwa() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    promptEvent = e
    notify()
  })
  window.addEventListener('appinstalled', () => {
    promptEvent = null
    installed = true
    notify()
  })
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch((err) => console.warn('[pwa] service worker failed:', err))
    })
  }
}

/* True when an Install button is useful on this device. */
const canInstall = () => !installed && !isStandalone() && (Boolean(promptEvent) || isIOS || isAndroid)

export function useCanInstall() {
  return useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn) }, canInstall)
}

/* Shows the browser's own install window if it has one, else our steps. */
export async function installApp() {
  if (!promptEvent) {
    window.dispatchEvent(new Event(OPEN_INSTALL_EVENT))
    return
  }
  const e = promptEvent
  promptEvent = null
  await e.prompt()
  await e.userChoice
  notify()
}
