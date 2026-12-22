import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ShoppingCart, X, Trash2, ExternalLink, Copy, Check } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { UH_SUBJECTS } from '../data/constants'
import { useCart, groupByLevel, removeFromCart, clearLevel, orderText, usableMap, prefilledFormUrl, OPEN_CART_EVENT, recordCheckout } from '../lib/cart'
import { useDiscounts, priceCart } from '../lib/discounts'
import Price from './Price'
import SuggestAdd from './SuggestAdd'

const levelLabel = (subject, level) => {
  const s = UH_SUBJECTS.find(x => x.id === subject)
  const t = s?.tracks.find(x => x.id === level)
  return s && t ? `${s.label} · ${t.label}` : `${subject} · ${level}`
}

/* Floating cart button (bottom left) and the checkout sheet it opens.
   Shows only when the cart has something in it. */
export default function CartButton() {
  const items = useCart()
  const [open, setOpen] = useState(false)
  const count = items.length
  const [levels, setLevels] = useState(null)   // "subject/level" → { cart_enabled, cart_form_url }

  useEffect(() => {
    if (!count) return
    let alive = true
    supabase.from('subject_visibility').select('subject, study_level, cart_enabled, cart_form_url, cart_form_map, booking_on_site')
      .then(({ data }) => {
        if (!alive) return
        const map = {}
        ;(data || []).forEach(r => { map[`${r.subject}/${r.study_level}`] = r })
        setLevels(map)
      })
    return () => { alive = false }
  }, [count > 0])
  // A student's own prices show only on levels booked on the website.
  const onSite = (i) => !!levels?.[`${i.subject}/${i.level}`]?.booking_on_site
  const discounts = useDiscounts(items.some(onSite))
  const own = priceCart(items.filter(onSite), discounts)
  const priced = items.map(i => own.find(x => x.key === i.key) || { ...i, full: Number(i.price || 0) })

  useEffect(() => { if (!count) setOpen(false) }, [count])
  // The navbar's View cart button opens the same sheet.
  useEffect(() => {
    const onOpen = () => setOpen(true)
    window.addEventListener(OPEN_CART_EVENT, onOpen)
    return () => window.removeEventListener(OPEN_CART_EVENT, onOpen)
  }, [])
  if (!count) return null

  const total = priced.reduce((s, i) => s + Number(i.price || 0), 0)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}
        className="fixed bottom-6 left-6 z-50 inline-flex items-center gap-2 pl-4 pr-5 py-3 rounded-full text-white font-semibold shadow-xl hover:scale-[1.03] transition-transform"
        style={{ background: 'linear-gradient(135deg, #003F87, #0047AB)' }}
        aria-label={`Open cart, ${count} item${count === 1 ? '' : 's'}`}>
        <span className="relative">
          <ShoppingCart className="w-5 h-5" />
          <span className="absolute -top-2 -right-2 min-w-[18px] h-[18px] px-1 rounded-full text-[11px] leading-[18px] text-center font-bold"
            style={{ background: '#f0a500', color: '#0a1628' }}>{count}</span>
        </span>
        <span className="text-sm">{total.toLocaleString()} EGP</span>
      </button>
      {open && <CartSheet items={priced} levels={levels} onClose={() => setOpen(false)} />}
    </>
  )
}

function CartSheet({ items, levels, onClose }) {
  const { user } = useAuth()
  const groups = groupByLevel(items)
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center" role="dialog" aria-modal="true" aria-label="Your cart">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative w-full sm:max-w-lg max-h-[88vh] overflow-y-auto bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl">
        <div className="sticky top-0 bg-white px-6 py-4 flex items-center justify-between" style={{ borderBottom: '1px solid #f1f5f9' }}>
          <h2 className="text-xl font-bold text-gray-900" style={{ fontFamily: 'Playfair Display, serif' }}>Your cart</h2>
          <button type="button" onClick={onClose} className="p-2 rounded-full hover:bg-gray-100" aria-label="Close cart">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>
        <div className="p-6 space-y-6">
          {groups.map(g => (
            <LevelCheckout key={g.key} group={g} level={levels?.[g.key]} loading={!levels} user={user} onClose={onClose} />
          ))}
        </div>
      </div>
    </div>
  )
}

function LevelCheckout({ group, level, loading, user, onClose }) {
  const navigate = useNavigate()
  const onSite = !!(level?.cart_enabled && level?.booking_on_site)
  const studentName = user?.name
  const [copied, setCopied] = useState(false)
  const label = levelLabel(group.subject, group.level)
  const formUrl = level?.cart_enabled && /^https:\/\//.test(level?.cart_form_url || '') ? level.cart_form_url : null
  // When the level's form is matched, checkout opens it with the picks already ticked.
  const map = formUrl ? usableMap(level?.cart_form_map, level.cart_form_url) : null

  async function copyOrder() {
    const text = orderText(group, label, studentName)
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 4000)
      return true
    } catch {
      return false
    }
  }

  async function checkout() {
    // Start copying the order list, then open the form, both inside the tap,
    // so phones allow the copy and the new tab.
    const target = map ? prefilledFormUrl(map, group, user) : formUrl
    const copying = map ? Promise.resolve() : copyOrder()
    const win = window.open(target, '_blank')
    if (win) win.opener = null
    if (user) recordCheckout(group)
    await copying
    if (!win) window.location.href = target
  }

  return (
    <div className="rounded-2xl border border-gray-200 overflow-hidden">
      <div className="px-5 py-3 flex items-center justify-between" style={{ background: '#f8faff' }}>
        <p className="font-semibold text-gray-900 text-sm">{label}</p>
        <button type="button" onClick={() => clearLevel(group.key)} className="text-xs text-gray-400 hover:text-red-600">Empty</button>
      </div>
      <ul className="divide-y divide-gray-100">
        {group.items.map(i => (
          <li key={i.key} className="px-5 py-3 flex items-center gap-3">
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-900 truncate">{i.courseTitle}</p>
              <p className="text-xs text-gray-400">{i.itemTitle || 'Whole module'}</p>
            </div>
            <Price {...i} className="text-sm font-semibold text-gray-900" />
            <button type="button" onClick={() => removeFromCart(i.key)} className="p-1.5 rounded-lg hover:bg-red-50" aria-label={`Remove ${i.courseTitle} ${i.itemTitle || ''}`}>
              <Trash2 className="w-4 h-4 text-gray-400" />
            </button>
          </li>
        ))}
      </ul>
      <div className="px-5 py-4 space-y-3" style={{ borderTop: '1px solid #f1f5f9' }}>
        {onSite && <SuggestAdd group={group} />}
        <div className="flex items-center justify-between">
          <span className="text-sm text-gray-500">Total</span>
          <span className="text-xl font-bold text-gray-900">{group.total.toLocaleString()} EGP</span>
        </div>
        {loading ? (
          <p className="text-xs text-gray-400">Checking the order form…</p>
        ) : onSite ? (
          <button type="button" onClick={() => { onClose(); navigate(`/book/${group.key}`) }}
            className="w-full px-5 py-3 rounded-xl text-sm font-bold shadow-md" style={{ background: '#f0a500', color: '#0a1628' }}>
            Continue to booking
          </button>
        ) : formUrl ? (
          <>
            <button type="button" onClick={checkout}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold text-white shadow-md hover:scale-[1.01] transition-transform"
              style={{ background: 'linear-gradient(135deg, #f0a500, #d97706)' }}>
              <ExternalLink className="w-4 h-4" /> Checkout: go to the order form
            </button>
            <p className="text-xs text-gray-500">
              By checking out you agree to our{' '}
              <a href="/terms" target="_blank" rel="noopener noreferrer" className="text-primary font-semibold hover:underline">Terms</a>.
              All sales are final, as our{' '}
              <a href="/refund-policy" target="_blank" rel="noopener noreferrer" className="text-primary font-semibold hover:underline">Refund Policy</a> explains.
            </p>
            {map ? (
              <p className="text-xs text-gray-400">
                The form opens with your modules already ticked. Check them, then add your payment details and receipt there.
              </p>
            ) : (
              <>
                <button type="button" onClick={copyOrder}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium border border-gray-200 text-gray-700 hover:bg-gray-50">
                  {copied ? <><Check className="w-4 h-4 text-emerald-600" /> Order list copied</> : <><Copy className="w-4 h-4" /> Copy my order list</>}
                </button>
                <p className="text-xs text-gray-400">
                  {copied
                    ? 'Your order list is copied. Paste it into the form so we know what you picked.'
                    : 'Checkout copies your order list too, so you can paste it into the form.'}
                </p>
              </>
            )}
          </>
        ) : (
          <p className="text-xs text-amber-700 bg-amber-50 rounded-lg px-3 py-2">
            Ordering by cart isn't open for this level right now. You can still buy each test from its own page.
          </p>
        )}
      </div>
    </div>
  )
}
