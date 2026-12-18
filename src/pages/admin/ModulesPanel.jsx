import { useEffect, useMemo, useState } from 'react'
import { ChevronDown, Package } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { UH_SUBJECTS } from '../../data/constants'
import { Field, Panel, SaveButton, Toggle, inputCls, isHttps, toPrice, useSave } from './ui'

const LEVEL_LABEL = { ifp: 'IFP', 'level-4': 'Level 4', 'level-5': 'Level 5' }
const subjectLabel = (id) => UH_SUBJECTS.find(s => s.id === id)?.label || id

/* Modules, their parts (tests and finals) and bundles: titles, prices,
   order form links and whether each is shown in the store. */
export default function ModulesPanel() {
  const [courses, setCourses] = useState([])
  const [bundles, setBundles] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [filter, setFilter] = useState('all')

  useEffect(() => {
    (async () => {
      const [c, b] = await Promise.all([
        supabase.from('courses')
          .select('id, slug, title, subtitle, subject, study_level, price_egp, old_price_egp, bundle_price_egp, buy_form_url, free_revision_youtube_url, published, created_at, course_items(id, title, slug, price_egp, published, order_index)')
          .order('created_at'),
        supabase.from('bundles').select('id, name, subject, study_level, price_egp, published').order('name'),
      ])
      if (c.error || b.error) setLoadError((c.error || b.error).message)
      setCourses(c.data || [])
      setBundles(b.data || [])
      setLoading(false)
    })()
  }, [])

  const groups = useMemo(() => {
    const keys = []
    UH_SUBJECTS.forEach(s => s.tracks.forEach(t => keys.push(`${s.id}/${t.id}`)))
    ;[...courses, ...bundles].forEach(x => {
      const k = `${x.subject}/${x.study_level}`
      if (!keys.includes(k)) keys.push(k)
    })
    return keys
      .filter(k => filter === 'all' || k === filter)
      .map(k => {
        const [subject, level] = k.split('/')
        return {
          key: k,
          title: `${subjectLabel(subject)} · ${LEVEL_LABEL[level] || level}`,
          courses: courses.filter(c => `${c.subject}/${c.study_level}` === k),
          bundles: bundles.filter(b => `${b.subject}/${b.study_level}` === k),
        }
      })
      .filter(g => g.courses.length || g.bundles.length || filter !== 'all')
  }, [courses, bundles, filter])

  if (loading) return <p className="text-sm text-gray-400">Loading modules…</p>

  return (
    <div className="space-y-6">
      {loadError && <p className="text-sm text-red-600">Could not load everything: {loadError}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm text-gray-500">Show</span>
        <select className={`${inputCls} w-auto`} value={filter} onChange={e => setFilter(e.target.value)}>
          <option value="all">Every level</option>
          {UH_SUBJECTS.flatMap(s => s.tracks.map(t => (
            <option key={`${s.id}/${t.id}`} value={`${s.id}/${t.id}`}>{s.label} · {t.label}</option>
          )))}
        </select>
        <span className="text-xs text-gray-400">Changes show in the store the next time a student opens the site.</span>
      </div>

      {groups.map(g => (
        <Panel key={g.key} title={g.title}
          subtitle={`${g.courses.length} module${g.courses.length === 1 ? '' : 's'} · ${g.bundles.length} bundle${g.bundles.length === 1 ? '' : 's'}`}>
          {g.courses.length === 0 && g.bundles.length === 0 && (
            <p className="text-sm text-gray-400">Nothing on this level yet.</p>
          )}
          <div className="space-y-4">
            {g.courses.map(c => <CourseRow key={c.id} course={c} />)}
          </div>
          {g.bundles.length > 0 && (
            <div className="mt-6">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                <Package className="w-4 h-4" /> Bundles
              </p>
              <div className="space-y-3">
                {g.bundles.map(b => <BundleRow key={b.id} bundle={b} />)}
              </div>
            </div>
          )}
        </Panel>
      ))}
    </div>
  )
}

function CourseRow({ course }) {
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({
    title: course.title || '',
    subtitle: course.subtitle || '',
    price: course.price_egp ?? '',
    oldPrice: course.old_price_egp ?? '',
    bundlePrice: course.bundle_price_egp ?? '',
    buyUrl: course.buy_form_url || '',
    youtube: course.free_revision_youtube_url || '',
    published: !!course.published,
  })
  const [state, run, fail] = useSave()
  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }))
  const items = [...(course.course_items || [])].sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0))

  function save() {
    const price = toPrice(form.price), oldPrice = toPrice(form.oldPrice), bundlePrice = toPrice(form.bundlePrice)
    if ([price, oldPrice, bundlePrice].some(Number.isNaN)) return fail('Prices must be whole numbers.')
    if (!form.title.trim()) return fail('Add a title.')
    if (form.buyUrl.trim() && !isHttps(form.buyUrl)) return fail('The order form link must start with https://')
    if (form.youtube.trim() && !isHttps(form.youtube)) return fail('The YouTube link must start with https://')
    return run(() => supabase.from('courses').update({
      title: form.title.trim(),
      subtitle: form.subtitle.trim() || null,
      price_egp: price,
      old_price_egp: oldPrice,
      bundle_price_egp: bundlePrice,
      buy_form_url: form.buyUrl.trim() || null,
      free_revision_youtube_url: form.youtube.trim() || null,
      published: form.published,
    }).eq('id', course.id).select('id'))
  }

  return (
    <div className="rounded-2xl border border-gray-200">
      <button type="button" onClick={() => setOpen(o => !o)}
        className="w-full flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-left hover:bg-slate-50/60 rounded-2xl">
        <div className="min-w-0">
          <p className="font-semibold text-gray-900 truncate">{form.title || course.slug}</p>
          <p className="text-xs text-gray-400">
            {form.price !== '' ? `${form.price} EGP` : 'No price'} · {items.length} part{items.length === 1 ? '' : 's'}
          </p>
        </div>
        <span className="flex items-center gap-3">
          <span className={`text-xs px-2.5 py-1 rounded-full font-medium border ${form.published
            ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-gray-50 text-gray-500 border-gray-200'}`}>
            {form.published ? 'Shown' : 'Hidden'}
          </span>
          <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${open ? 'rotate-180' : ''}`} />
        </span>
      </button>

      {open && (
        <div className="px-5 pb-5 space-y-4 border-t border-gray-100 pt-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Field label="Module title"><input className={inputCls} value={form.title} onChange={set('title')} /></Field>
            <Field label="Subtitle"><input className={inputCls} value={form.subtitle} onChange={set('subtitle')} /></Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Price (EGP)"><input className={inputCls} value={form.price} onChange={set('price')} inputMode="numeric" /></Field>
            <Field label="Old price, shown crossed out (EGP)"><input className={inputCls} value={form.oldPrice} onChange={set('oldPrice')} inputMode="numeric" /></Field>
            <Field label="Whole-module price (EGP)"><input className={inputCls} value={form.bundlePrice} onChange={set('bundlePrice')} inputMode="numeric" /></Field>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Field label="Order form link"><input className={inputCls} value={form.buyUrl} onChange={set('buyUrl')} placeholder="https://forms.gle/…" /></Field>
            <Field label="Free revision session (YouTube link)"><input className={inputCls} value={form.youtube} onChange={set('youtube')} placeholder="https://youtu.be/…" /></Field>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Toggle checked={form.published} onChange={v => setForm(f => ({ ...f, published: v }))} label={form.published ? 'Shown in the store' : 'Hidden from the store'} />
            <SaveButton state={state} onClick={save} label="Save module" />
          </div>

          {items.length > 0 && (
            <div className="pt-4 border-t border-gray-100">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Parts of this module</p>
              <div className="space-y-2">
                {items.map(it => <ItemRow key={it.id} item={it} />)}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function ItemRow({ item }) {
  const [form, setForm] = useState({ title: item.title || '', price: item.price_egp ?? '', published: !!item.published })
  const [state, run, fail] = useSave()

  function save() {
    const price = toPrice(form.price)
    if (Number.isNaN(price)) return fail('The price must be a whole number.')
    if (!form.title.trim()) return fail('Add a title.')
    return run(() => supabase.from('course_items').update({
      title: form.title.trim(), price_egp: price, published: form.published,
    }).eq('id', item.id).select('id'))
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-[1fr_140px_auto_auto] items-end gap-3 rounded-xl bg-gray-50 p-3">
      <Field label={`Title (${item.slug})`}><input className={inputCls} value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} /></Field>
      <Field label="Price (EGP)"><input className={inputCls} value={form.price} onChange={e => setForm(f => ({ ...f, price: e.target.value }))} inputMode="numeric" /></Field>
      <div className="pb-2"><Toggle checked={form.published} onChange={v => setForm(f => ({ ...f, published: v }))} label={form.published ? 'Shown' : 'Hidden'} /></div>
      <div className="pb-0.5"><SaveButton state={state} onClick={save} /></div>
    </div>
  )
}

function BundleRow({ bundle }) {
  const [form, setForm] = useState({ name: bundle.name || '', price: bundle.price_egp ?? '', published: !!bundle.published })
  const [state, run, fail] = useSave()

  function save() {
    const price = toPrice(form.price)
    if (Number.isNaN(price)) return fail('The price must be a whole number.')
    if (!form.name.trim()) return fail('Add a name.')
    return run(() => supabase.from('bundles').update({
      name: form.name.trim(), price_egp: price, published: form.published,
    }).eq('id', bundle.id).select('id'))
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-[1fr_140px_auto_auto] items-end gap-3 rounded-xl bg-gray-50 p-3">
      <Field label="Bundle name"><input className={inputCls} value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} /></Field>
      <Field label="Price (EGP)"><input className={inputCls} value={form.price} onChange={e => setForm(f => ({ ...f, price: e.target.value }))} inputMode="numeric" /></Field>
      <div className="pb-2"><Toggle checked={form.published} onChange={v => setForm(f => ({ ...f, published: v }))} label={form.published ? 'Shown' : 'Hidden'} /></div>
      <div className="pb-0.5"><SaveButton state={state} onClick={save} /></div>
    </div>
  )
}
