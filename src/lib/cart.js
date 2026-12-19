import { useSyncExternalStore } from 'react'
import { supabase } from './supabase'

/* The store cart. It lives in this browser only (localStorage), so a student's
   picks survive a refresh. Items are grouped by level, because each level has
   its own order form; checkout happens one level at a time.

   An item is either a whole module (itemId null) or one test or final in it. */

const KEY = 'nexus-cart-v1'
const listeners = new Set()

function read() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}

let items = typeof window === 'undefined' ? [] : read()

function write(next) {
  items = next
  try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* private mode: keep it in memory */ }
  listeners.forEach(l => l())
}

if (typeof window !== 'undefined') {
  // Keep two open tabs in step.
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) { items = read(); listeners.forEach(l => l()) }
  })
}

export const levelKey = (subject, level) => `${subject}/${level}`
export const itemKey = (courseSlug, itemId) => (itemId ? `${courseSlug}#${itemId}` : courseSlug)

/* The modules a cart entry covers: one for a module or a test, several for a bundle. */
export const modulesOf = (entry) => (entry.components ? entry.components.map(c => c.courseSlug) : [entry.courseSlug])

export function addToCart(entry) {
  const key = itemKey(entry.courseSlug, entry.itemId)
  // One pick per module, because each order form takes one choice per module:
  // a whole module, one test or a bundle replaces anything else that covers
  // the same module.
  const mine = new Set(modulesOf(entry))
  const next = items.filter(i => i.key !== key && !modulesOf(i).some(m => mine.has(m)))
  write([...next, { ...entry, key, addedAt: Date.now() }])
}

export function removeFromCart(key) {
  write(items.filter(i => i.key !== key))
}

export function clearLevel(lk) {
  write(items.filter(i => levelKey(i.subject, i.level) !== lk))
}

function subscribe(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function useCart() {
  return useSyncExternalStore(subscribe, () => items, () => [])
}

/* Cart items grouped by level, in the order they were first added. */
export function groupByLevel(list) {
  const groups = new Map()
  list.forEach(i => {
    const k = levelKey(i.subject, i.level)
    if (!groups.has(k)) groups.set(k, { key: k, subject: i.subject, level: i.level, items: [] })
    groups.get(k).items.push(i)
  })
  return [...groups.values()].map(g => ({ ...g, total: g.items.reduce((s, i) => s + Number(i.price || 0), 0) }))
}

/* The order as plain text, for the student to paste into the Google form. */
export function orderText(group, levelLabel, studentName) {
  const lines = group.items.map(i => `- ${i.courseTitle} · ${i.itemTitle || 'whole module'} · ${Number(i.price || 0).toLocaleString()} EGP`)
  return [
    `Nexus 101 order${levelLabel ? ` (${levelLabel})` : ''}`,
    ...(studentName ? [`Name: ${studentName}`] : []),
    ...lines,
    `Total: ${group.total.toLocaleString()} EGP`,
  ].join('\n')
}

/* ── Prefilled order forms ─────────────────────────────────────────────
   Each level's Google form has one question per module (Whole Module,
   Test 1, Not Booking...). cart_form_map, kept per level in the database,
   says which form answer matches each module and test on the site:

   { short: the form link it was made for, base: the form's viewform address,
     name, email, phone: entry ids of those questions,
     modules: { "<course slug>": { entry, whole, items: { "<item slug>": answer }, none } } }

   The map is used only while the level's form link is still the one it was
   made for, so pasting a new form link in the portal never ticks wrong boxes. */

export function usableMap(map, formUrl) {
  return map && map.base && map.modules && map.short === formUrl ? map : null
}

/* The form answer for one cart pick, or null when the form has no match. */
export function formAnswer(map, courseSlug, itemSlug) {
  const m = map?.modules?.[courseSlug]
  if (!m) return null
  return itemSlug ? (m.items?.[itemSlug] ?? null) : (m.whole ?? null)
}

/* The level's form address with the cart's picks (and the student's details) filled in. */
/* Can this bundle go in the cart? Yes when the form has a bundle answer for it
   (map.bundles), or a box for every module and test inside it. */
export function bundleFits(map, bundleId, components) {
  if (!map) return true
  if (map.bundles?.[bundleId]) return true
  return components.length > 0 && components.every(c => formAnswer(map, c.courseSlug, c.itemSlug) != null)
}

/* The form answer for each question, worked out from everything in the cart. */
function formPicks(map, group) {
  const picks = {}
  group.items.forEach(i => {
    if (i.components) {
      const own = map.bundles?.[i.bundleId]
      if (own) picks._bundles = own
      else i.components.forEach(c => { picks[c.courseSlug] = formAnswer(map, c.courseSlug, c.itemSlug) })
    } else {
      picks[i.courseSlug] = formAnswer(map, i.courseSlug, i.itemId ? i.itemSlug : null)
    }
  })
  return picks
}

export function prefilledFormUrl(map, group, user) {
  const q = new URLSearchParams({ usp: 'pp_url' })
  if (map.name && user?.name) q.append(`entry.${map.name}`, user.name)
  if (map.email && user?.email) q.append(`entry.${map.email}`, user.email)
  if (map.phone && user?.whatsappNumber) q.append(`entry.${map.phone}`, user.whatsappNumber)
  const picks = formPicks(map, group)
  Object.entries(map.modules).forEach(([slug, m]) => {
    const answer = picks[slug]
    if (answer) q.append(`entry.${m.entry}`, answer)
    else if (m.none) q.append(`entry.${m.entry}`, m.none)
  })
  return `${map.base}?${q.toString()}`
}

/* Lets any button (the navbar's View cart, say) open the cart sheet. */
export const OPEN_CART_EVENT = 'nexus-open-cart'
export const openCart = () => window.dispatchEvent(new Event(OPEN_CART_EVENT))

/* Saves a checkout for the admin's Orders tab. The database fills in who the
   student is from their own profile. Never blocks or breaks the checkout. */
export function recordCheckout(group) {
  try {
    const items = group.items.map(i => ({
      module: String(i.courseTitle || '').slice(0, 200),
      pick: String(i.itemTitle || 'Whole module').slice(0, 100),
      price: Number(i.price || 0),
    }))
    supabase.from('cart_orders')
      .insert({ subject: group.subject, study_level: group.level, items, total_egp: group.total })
      .then(({ error }) => { if (error) console.warn('[cart] checkout not saved:', error.message) }, () => {})
  } catch { /* the form still opens */ }
}
