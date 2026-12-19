import { useSyncExternalStore } from 'react'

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

export function addToCart(entry) {
  const key = itemKey(entry.courseSlug, entry.itemId)
  let next = items.filter(i => i.key !== key)
  // One pick per module, because each order form takes one choice per module:
  // a whole module or one test replaces anything else from the same module.
  next = next.filter(i => i.courseSlug !== entry.courseSlug)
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
export function prefilledFormUrl(map, group, user) {
  const q = new URLSearchParams({ usp: 'pp_url' })
  if (map.name && user?.name) q.append(`entry.${map.name}`, user.name)
  if (map.email && user?.email) q.append(`entry.${map.email}`, user.email)
  if (map.phone && user?.whatsappNumber) q.append(`entry.${map.phone}`, user.whatsappNumber)
  Object.entries(map.modules).forEach(([slug, m]) => {
    const pick = group.items.find(i => i.courseSlug === slug)
    const answer = pick ? formAnswer(map, slug, pick.itemId ? pick.itemSlug : null) : null
    if (answer) q.append(`entry.${m.entry}`, answer)
    else if (m.none) q.append(`entry.${m.entry}`, m.none)
  })
  return `${map.base}?${q.toString()}`
}
