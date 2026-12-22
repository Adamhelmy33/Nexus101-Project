import { TABS, sheetPick } from './sheet.js'

export class BookingError extends Error {}
const fail = (msg) => { throw new BookingError(msg) }
const same = (a, b) => String(a).toLowerCase() === String(b).toLowerCase()

/* The best single discount for one pick. Discounts never add up.
   discounts: rows of my_discounts() / student_discounts(). `part` is the pick in
   the sheet's names. Returns { price, full, reason, source }. */
export function bestPrice(full, part, discounts) {
  let best = { price: full, full, reason: null, source: null }
  if (!part) return best
  for (const d of discounts || []) {
    if (d.module && !same(d.module, part.module)) continue
    if (d.item && !same(d.item, part.item)) continue
    let price = d.fixed_price != null ? Number(d.fixed_price) : Math.round(full * (1 - Number(d.percent) / 100))
    if (d.max_off) price = Math.max(price, full - Number(d.max_off))
    if (price > 0 && price < best.price) best = { price, full, reason: d.reason, source: d.source }
  }
  return best
}

/* Prices single picks together. A one_line discount (a friend reward) is used
   on one pick only: the one where it saves the most. items: [{ full, part }] */
export function applyDiscounts(items, discounts) {
  const all = discounts || []
  const out = items.map((i) => bestPrice(i.full, i.part, all.filter((d) => !d.one_line)))
  const taken = new Set()
  for (const d of all.filter((x) => x.one_line).sort((a, b) => b.percent - a.percent)) {
    let best = null
    items.forEach((i, n) => {
      const p = bestPrice(i.full, i.part, [d])
      if (!taken.has(n) && p.price < out[n].price && (!best || out[n].price - p.price > best.saves)) best = { n, p, saves: out[n].price - p.price }
    })
    if (best) { out[best.n] = best.p; taken.add(best.n) }
  }
  // extra: what Money main Calc must take off by itself. It already works out
  // the returning-student and alumni offers, so only the part beyond those.
  const offers = all.filter((d) => String(d.source).startsWith('offer:'))
  return out.map((p, n) => ({
    ...p, extra: p.source && !p.source.startsWith('offer:') ? bestPrice(items[n].full, items[n].part, offers).price - p.price : 0,
  }))
}

/* Turns the student's picks into priced lines, using only what the database
   says. The browser sends which modules, never how much.

   picks: [{ courseSlug, itemId } | { bundleId }]   (itemId null = whole module)
   courses: rows with course_items; bundles: rows with bundle_components */
export function priceBooking(levelKey, picks, courses, bundles, discounts = []) {
  const t = TABS[levelKey]
  if (!t) fail('Booking on the website is not open for this level.')
  if (!Array.isArray(picks) || picks.length < 1 || picks.length > 20) fail('Your cart is empty.')
  const notYet = (title) => fail(`${title} can't be booked on the website yet. Message us on WhatsApp.`)
  const at = (row) => `${row.subject}/${row.study_level}` === levelKey

  const taken = new Set()
  const take = (p, title) => {
    if (!p) notYet(title)
    if (taken.has(p.module)) fail(`${p.module} is in your cart twice. Keep one choice for it.`)
    taken.add(p.module)
    return p
  }
  const partsOf = (b) => (b.bundle_components || []).map((c) => {
    const course = courses.find((x) => x.id === c.course_id)
    const item = c.item_id ? course?.course_items.find((i) => i.id === c.item_id) : null
    return course && (item || !c.item_id) ? sheetPick(levelKey, course.slug, item ? item.title : null) : null
  })
  const bundleLine = (b, parts) => ({ title: b.name, pick: 'Bundle', full: Number(b.price_egp), price: Number(b.price_egp), reason: null, source: null, bundleId: b.id, parts })

  let lines = []
  for (const pick of picks) {
    if (pick?.bundleId) {
      const b = bundles.find((x) => x.id === pick.bundleId)
      if (!b || !b.published || !at(b)) fail('A bundle in your cart is no longer on sale. Remove it and try again.')
      const parts = partsOf(b)
      if (!parts.length || parts.includes(null) || !(Number(b.price_egp) > 0) || (t.bundles && !t.bundles[b.id])) notYet(b.name)
      parts.forEach((p) => take(p, b.name))
      lines.push(bundleLine(b, parts))
      continue
    }
    const course = courses.find((x) => x.slug === pick?.courseSlug)
    if (!course || !course.published || !at(course)) fail('A module in your cart is no longer on sale. Remove it and try again.')
    const item = pick.itemId ? course.course_items.find((i) => i.id === pick.itemId && i.published) : null
    if (pick.itemId && !item) fail(`A test of ${course.title} in your cart is no longer on sale. Remove it and try again.`)
    const full = Number(item ? item.price_egp : course.bundle_price_egp)
    if (!(full > 0)) fail(`${course.title} has no price yet. Message us on WhatsApp.`)
    const part = take(sheetPick(levelKey, course.slug, item ? item.title : null), course.title)
    lines.push({ title: course.title, pick: item ? item.title : 'Whole module', full, parts: [part] })
  }
  const single = lines.filter((l) => l.pick !== 'Bundle')
  applyDiscounts(single.map((l) => ({ full: l.full, part: l.parts[0] })), discounts).forEach((p, n) => Object.assign(single[n], p))

  // Single picks that together are a bundle on sale get the bundle price when it
  // is cheaper. The calculator counts such a row as the bundle too.
  const id = (p) => `${p.module}|${p.item}`
  for (const b of bundles.filter((x) => x.published && at(x) && Number(x.price_egp) > 0 && (!t.bundles || t.bundles[x.id]))) {
    const parts = partsOf(b)
    if (parts.length < 2 || parts.includes(null)) continue
    const hit = parts.map((p) => lines.find((l) => l.pick !== 'Bundle' && id(l.parts[0]) === id(p)))
    if (hit.includes(undefined) || hit.reduce((s, l) => s + l.price, 0) <= Number(b.price_egp)) continue
    lines = [...lines.filter((l) => !hit.includes(l)), { ...bundleLine(b, parts), full: hit.reduce((s, l) => s + l.full, 0), reason: 'Bundle price' }]
  }
  if (t.bundles && lines.filter((l) => l.pick === 'Bundle').length > 1) fail('Choose one bundle only.')

  // The physio sheet has its own bundle column, with "Not Booking" beside the modules.
  const answers = {}
  for (const l of lines) if (!(t.bundles && l.pick === 'Bundle')) for (const p of l.parts) answers[p.module] = p.item
  const own = t.bundles && lines.find((l) => l.pick === 'Bundle')
  return {
    lines,
    full: lines.reduce((s, l) => s + l.full, 0),
    total: lines.reduce((s, l) => s + l.price, 0),
    answers,
    bundleName: own ? t.bundles[own.bundleId] : null,
  }
}
