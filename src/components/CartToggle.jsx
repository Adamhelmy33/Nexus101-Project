import { Check, Plus } from 'lucide-react'
import { useCart, addToCart, removeFromCart, itemKey } from '../lib/cart'

/* "Add to cart" / "In cart" button for a whole module, one test or a bundle.
   Pressing it again takes the pick out of the cart. */
export default function CartToggle({ entry, compact = false, label = 'Add to cart', full = false }) {
  const cart = useCart()
  const key = itemKey(entry.courseSlug, entry.itemId)
  const inCart = cart.some(i => i.key === key)
  // The whole module (or a bundle with it) is already in the cart.
  const covered = !inCart && entry.itemId && cart.some(i =>
    (i.courseSlug === entry.courseSlug && !i.itemId) ||
    (i.components && i.components.some(c => c.courseSlug === entry.courseSlug)))
  if (covered) {
    return <span className="text-xs text-emerald-700 font-medium px-2">In cart (with the module)</span>
  }
  return (
    <button type="button" onClick={() => (inCart ? removeFromCart(key) : addToCart(entry))}
      className={`${full ? 'w-full justify-center' : ''} flex items-center gap-1.5 ${compact ? 'px-3 py-2.5' : 'px-4 py-3'} rounded-xl text-sm font-semibold border transition-colors ${inCart
        ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'text-white border-transparent shadow-md hover:brightness-110'}`}
      style={inCart ? undefined : { background: 'linear-gradient(135deg, #f0a500, #d97706)' }}
      aria-pressed={inCart}>
      {inCart ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
      {inCart ? 'In cart' : label}
    </button>
  )
}
