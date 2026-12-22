import { useEffect, useState } from 'react'
import { Plus } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { addToCart } from '../lib/cart'
import { useDiscounts } from '../lib/discounts'
import { suggestFor } from '../lib/suggest'

const egp = (n) => `${Number(n).toLocaleString('en')} EGP`
const join = (l) => (l.length < 2 ? l[0] : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`)

/* "Add Science 1 and save 240 EGP", for one level of the cart. */
export default function SuggestAdd({ group }) {
  const { user } = useAuth()
  const discounts = useDiscounts(true)
  const [data, setData] = useState(null)
  const { subject, level } = group
  useEffect(() => {
    let alive = true
    const at = (q) => q.eq('subject', subject).eq('study_level', level).eq('published', true)
    Promise.all([
      at(supabase.from('courses').select('id, slug, title, published, bundle_price_egp, course_items(id, slug, title, price_egp, published)')),
      at(supabase.from('bundles').select('id, name, price_egp, published, bundle_components(course_id, item_id)')),
      user ? supabase.rpc('my_items') : { data: [] },
    ]).then(([c, b, m]) => { if (alive && !c.error && !b.error && !m.error) setData({ courses: c.data || [], bundles: b.data || [], mine: m.data || [] }) }, () => {})
    return () => { alive = false }
  }, [subject, level, user?.id])

  const s = data && suggestFor(group, data.courses, data.bundles, discounts, data.mine)
  if (!s) return null
  const names = join(s.add.map(e => `${e.courseTitle} (${e.itemTitle || 'whole module'})`))
  return (
    <div className="rounded-xl p-4" style={{ background: s.save ? '#ecfdf5' : '#f8faff', border: `1px solid ${s.save ? '#a7f3d0' : '#dbe7f8'}` }}>
      <p className="font-semibold text-gray-900">{s.save ? `Save ${egp(s.save)}` : 'Add another module?'}</p>
      <p className="text-sm text-gray-700 mt-0.5">
        {s.save ? `Add ${names} for ${egp(s.extra)} instead of ${egp(s.extra + s.save)}.` : `${names} is ${egp(s.extra)}.`}
      </p>
      <button type="button" onClick={() => addToCart(s.entry)}
        className="mt-3 inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-bold text-white" style={{ background: s.save ? '#047857' : '#0047AB' }}>
        <Plus className="w-4 h-4" /> {s.save ? `Add and save ${egp(s.save)}` : 'Add to my booking'}
      </button>
    </div>
  )
}
