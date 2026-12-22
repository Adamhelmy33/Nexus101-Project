import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import { useAuth } from '../contexts/AuthContext'
import { levelKey } from './cart'
import { sheetPick } from '../../supabase/functions/submit-booking/sheet.js'
import { applyDiscounts, bestPrice } from '../../supabase/functions/submit-booking/price.js'

/* The signed-in student's own discounts. Used only to show prices: the
   submit-booking function works them out again from the database. */
export function useDiscounts(on) {
  const { user } = useAuth()
  const [list, setList] = useState([])
  useEffect(() => {
    if (!on || !user) { setList([]); return }
    let alive = true
    supabase.rpc('my_discounts').then(({ data }) => { if (alive) setList(data || []) }, () => {})
    return () => { alive = false }
  }, [on, user?.id])
  return list
}

/* A whole cart level at once, so a one-module reward is counted once. */
export function priceCart(entries, discounts) {
  const singles = entries.filter(e => !e.bundleId)
  const priced = applyDiscounts(singles.map(e => ({
    full: Number(e.price || 0), part: sheetPick(levelKey(e.subject, e.level), e.courseSlug, e.itemId ? e.itemTitle : null),
  })), discounts)
  return entries.map(e => ({ ...e, ...(e.bundleId ? { full: Number(e.price || 0) } : priced[singles.indexOf(e)]) }))
}

/* { price, full, reason } for a cart entry. Bundles keep their own price. */
export function priceFor(entry, discounts) {
  const full = Number(entry.price || 0)
  if (entry.bundleId || !discounts?.length) return { price: full, full, reason: null }
  return bestPrice(full, sheetPick(levelKey(entry.subject, entry.level), entry.courseSlug, entry.itemId ? entry.itemTitle : null), discounts)
}
