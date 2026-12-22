import { levelKey, itemKey, modulesOf } from './cart'
import { priceCart } from './discounts'
import { sheetPick } from '../../supabase/functions/submit-booking/sheet.js'

const WHOLE = 'Whole module'
const low = (s) => String(s || '').toLowerCase()

/* What to offer beside the cart of one level.
   1. A bundle on sale that already holds something in the cart: what adding the
      rest costs and what it saves against buying the same things one by one,
      at this student's own prices.
   2. With no such bundle, one more module, at its own price and no saving.
   group: { subject, level, items }, courses: rows with course_items,
   bundles: rows with bundle_components, mine: what the student already has. */
export function suggestFor(group, courses, bundles, discounts, mine = []) {
  const lk = levelKey(group.subject, group.level)
  const course = (id) => courses.find(c => c.id === id && c.published)
  const entry = (c, i) => ({
    courseSlug: c.slug, courseTitle: c.title, subject: group.subject, level: group.level,
    itemId: i?.id || null, itemSlug: i?.slug || null, itemTitle: i?.title || null,
    price: Number(i ? i.price_egp : c.bundle_price_egp),
  })
  const sellable = (e) => e.price > 0 && sheetPick(lk, e.courseSlug, e.itemTitle)
  const owned = (e) => {
    const p = sheetPick(lk, e.courseSlug, e.itemTitle)
    return mine.some(m => low(m.module) === low(p.module) && (low(m.item) === low(p.item) || low(m.item) === low(WHOLE)))
  }
  const total = (list) => priceCart(list, discounts).reduce((s, e) => s + e.price, 0)

  const singles = group.items.filter(i => !i.bundleId)
  const keys = new Set(singles.map(i => itemKey(i.courseSlug, i.itemId)))
  const inCart = new Set(group.items.flatMap(modulesOf))

  const offers = []
  for (const b of bundles) {
    if (!b.published || !(Number(b.price_egp) > 0)) continue
    const parts = (b.bundle_components || []).map(x => {
      const c = course(x.course_id)
      const i = x.item_id ? c?.course_items.find(y => y.id === x.item_id && y.published) : null
      return c && (i || !x.item_id) ? entry(c, i) : null
    })
    if (parts.length < 2 || parts.includes(null) || !parts.every(sellable)) continue
    const have = parts.filter(p => keys.has(itemKey(p.courseSlug, p.itemId)))
    const add = parts.filter(p => !keys.has(itemKey(p.courseSlug, p.itemId)))
    if (!have.length || !add.length || add.some(p => inCart.has(p.courseSlug) || owned(p))) continue
    // The rest of the cart stays the same, so only the change in the total counts.
    const rest = singles.filter(i => !have.some(h => h.courseSlug === i.courseSlug))
    const now = total(singles), apart = total([...singles, ...add]), after = total(rest) + Number(b.price_egp)
    if (apart > after && after > now) offers.push({ kind: 'bundle', add, extra: after - now, save: apart - after,
      entry: { courseSlug: `bundle:${b.id}`, bundleId: b.id, components: parts.map(p => ({ courseSlug: p.courseSlug, itemSlug: p.itemSlug })),
        courseTitle: b.name, itemId: null, itemTitle: 'Bundle', subject: group.subject, level: group.level, price: Number(b.price_egp) } })
  }
  if (offers.length) return offers.sort((a, b) => a.add.length - b.add.length || b.save - a.save)[0]

  // The same test of another module first (both sit in one exam week), then anything on sale.
  const titles = singles.map(i => i.itemTitle)
  const more = courses.filter(c => c.published && !inCart.has(c.slug)).flatMap(c => {
    const all = [...c.course_items.filter(i => i.published).map(i => entry(c, i)), ...(titles.includes(null) ? [entry(c, null)] : [])]
    const ok = all.filter(e => sellable(e) && !owned(e))
    const best = ok.find(e => titles.includes(e.itemTitle)) || ok[0]
    return best ? [best] : []
  }).sort((a, b) => titles.includes(b.itemTitle) - titles.includes(a.itemTitle))
  if (!more.length) return null
  return { kind: 'module', add: [more[0]], extra: total([...singles, more[0]]) - total(singles), save: 0, entry: more[0] }
}
