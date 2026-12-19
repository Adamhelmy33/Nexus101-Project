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
  // A whole module replaces its single tests, and a single test replaces the whole module.
  next = entry.itemId
    ? next.filter(i => !(i.courseSlug === entry.courseSlug && !i.itemId))
    : next.filter(i => i.courseSlug !== entry.courseSlug)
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
