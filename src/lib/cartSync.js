import { useEffect, useRef } from 'react'
import { supabase } from './supabase'
import { groupByLevel } from './cart'

const quiet = (q) => q.then(({ error }) => { if (error) console.warn('[cart] not saved:', error.message) }, () => {})

/* Saves one level of a signed-in student's cart, so the team can follow up on
   a booking that was never finished. No items removes it. */
export function saveCart(subject, level, items, opened = false) {
  quiet(supabase.rpc('save_my_cart', {
    p_subject: subject, p_level: level, p_opened: opened,
    p_items: items.map(i => ({ module: String(i.courseTitle || '').slice(0, 200), pick: String(i.itemTitle || 'Whole module').slice(0, 100), price: Number(i.price || 0) })),
    p_total: items.reduce((s, i) => s + Number(i.price || 0), 0),
  }))
}

/* Keeps the saved copy in step while the site is open. A level is removed only
   when it empties here, so a second device with an empty cart clears nothing. */
export function useCartSync(items, user) {
  const saved = useRef({})
  useEffect(() => { saved.current = {} }, [user?.id])
  useEffect(() => {
    if (!user || user.isAdmin) return
    const now = Object.fromEntries(groupByLevel(items).map(g => [g.key, g]))
    for (const key of Object.keys(saved.current)) {
      if (!now[key]) { delete saved.current[key]; saveCart(...key.split('/'), []) }
    }
    const t = setTimeout(() => {
      for (const [key, g] of Object.entries(now)) {
        const mark = JSON.stringify(g.items.map(i => [i.key, i.price]))
        if (saved.current[key] === mark) continue
        saved.current[key] = mark
        saveCart(g.subject, g.level, g.items)
      }
    }, 1500)
    return () => clearTimeout(t)
  }, [items, user])
}
