import { useEffect, useMemo, useState } from 'react'
import { ChevronDown, Package, Plus, X } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { UH_SUBJECTS } from '../../data/constants'
import { Field, Panel, SaveButton, Toggle, inputCls, isHttps, toPrice, useSave } from './ui'

const LEVEL_LABEL = { ifp: 'IFP', 'level-4': 'Level 4', 'level-5': 'Level 5' }
const subjectLabel = (id) => UH_SUBJECTS.find(s => s.id === id)?.label || id

/* The three kinds of part a module can have (the database allows only these). */
const PARTS = [
  { slug: 'test-1', label: 'Test 1', order: 1 },
  { slug: 'test-2', label: 'Test 2', order: 2 },
  { slug: 'final',  label: 'Final',  order: 3 },
]
const COURSE_FIELDS = 'id, slug, title, subtitle, description, icon, topics_list, subject, study_level, university_id, price_egp, old_price_egp, bundle_price_egp, buy_form_url, free_revision_youtube_url, published, created_at, course_items(id, title, slug, price_egp, published, order_index), course_instructors(instructor_id)'

/* Icons to pick from on a module's store card (any emoji can be typed too). */
const ICONS = ['📚', '🧠', '🦴', '💊', '🧪', '🔬', '🩺', '🧬', '📐', '⚙️', '⚡', '💻', '📊', '🫀']

/* Topics are typed one per line and stored as a list. */
const topicsToText = (list) => (Array.isArray(list) ? list.join('\n') : '')
const textToTopics = (text) => text.split('\n').map(t => t.trim()).filter(Boolean)

function IconPicker({ value, onChange }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <input className={`${inputCls} w-16 text-center text-lg`} value={value} onChange={e => onChange(e.target.value)} maxLength={4} />
      {ICONS.map(ic => (
        <button key={ic} type="button" onClick={() => onChange(ic)}
          className={`w-9 h-9 rounded-lg text-lg border ${value === ic ? 'border-blue-500 bg-blue-50' : 'border-gray-200 bg-white hover:bg-gray-50'}`}>
          {ic}
        </button>
      ))}
    </div>
  )
}

/* Instructors shown as "Taught by" on the store card. Tap a name to add or remove it. */
function InstructorPicker({ instructors, value, onChange }) {
  if (!instructors.length) return <p className="text-sm text-gray-400">No instructors yet. Add them in the Team tab.</p>
  const toggle = (id) => onChange(value.includes(id) ? value.filter(x => x !== id) : [...value, id])
  return (
    <div className="flex flex-wrap gap-2">
      {instructors.map(ins => {
        const on = value.includes(ins.id)
        return (
          <button key={ins.id} type="button" onClick={() => toggle(ins.id)}
            className={`px-3 py-1.5 rounded-full text-sm border transition-colors ${on
              ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'}`}>
            {ins.name}{ins.visible === false ? ' (hidden)' : ''}
          </button>
        )
      })}
    </div>
  )
}

/* Makes a module's instructor links match the picked list. */
async function saveInstructors(courseId, before, after) {
  const add = after.filter(id => !before.includes(id))
  const remove = before.filter(id => !after.includes(id))
  if (add.length) {
    const r = await supabase.from('course_instructors').insert(add.map(id => ({ course_id: courseId, instructor_id: id }))).select('instructor_id')
    if (r.error) return r
    if (!r.data?.length) return { error: new Error('Instructors not saved. Sign in with an admin account.') }
  }
  if (remove.length) {
    const r = await supabase.from('course_instructors').delete().eq('course_id', courseId).in('instructor_id', remove).select('instructor_id')
    if (r.error) return r
    if (r.data?.length !== remove.length) return { error: new Error('Instructors not removed. Sign in with an admin account.') }
  }
  return { error: null }
}

/* A web address for the new module, from its title: "Anatomy 2" → "anatomy-2-k3f9". */
function makeSlug(title) {
  const base = title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'module'
  return `${base}-${Math.random().toString(36).slice(2, 6)}`
}

/* Modules, their parts (tests and finals) and bundles: titles, prices,
   order form links and whether each is shown in the store. */
export default function ModulesPanel() {
  const [courses, setCourses] = useState([])
  const [bundles, setBundles] = useState([])
  const [instructors, setInstructors] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [filter, setFilter] = useState('all')
  const [adding, setAdding] = useState(false)
  const [addingBundle, setAddingBundle] = useState(false)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    (async () => {
      const [c, b, i] = await Promise.all([
        supabase.from('courses')
          .select(COURSE_FIELDS)
          .order('created_at'),
        supabase.from('bundles').select('id, name, subject, study_level, price_egp, published').order('name'),
        supabase.from('instructors').select('id, name, visible, position, created_at')
          .order('position', { ascending: true, nullsFirst: false }).order('created_at'),
      ])
      if (c.error || b.error || i.error) setLoadError((c.error || b.error || i.error).message)
      setCourses(c.data || [])
      setBundles(b.data || [])
      setInstructors(i.data || [])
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

  // New modules go under the same university as the existing ones.
  const universityId = useMemo(() => {
    const counts = {}
    courses.forEach(c => { if (c.university_id) counts[c.university_id] = (counts[c.university_id] || 0) + 1 })
    return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] || null
  }, [courses])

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
        {!adding && !addingBundle && (
          <span className="ml-auto flex flex-wrap gap-2">
            <button type="button" onClick={() => { setNotice(''); setAdding(true) }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold text-white hover:opacity-90"
              style={{ background: '#0047AB' }}>
              <Plus className="w-4 h-4" /> Add module
            </button>
            <button type="button" onClick={() => { setNotice(''); setAddingBundle(true) }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold border border-blue-200 text-blue-800 bg-white hover:bg-blue-50">
              <Package className="w-4 h-4" /> Add bundle
            </button>
          </span>
        )}
      </div>

      {notice && !adding && !addingBundle && (
        <p className="text-sm rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-2.5">{notice}</p>
      )}

      {addingBundle && (
        <NewBundleForm
          defaultLevel={filter !== 'all' ? filter : ''}
          courses={courses}
          onCancel={() => setAddingBundle(false)}
          onCreated={(bundle, problem) => {
            setNotice(problem || `"${bundle.name}" was added${bundle.published ? ' and is now in the store' : ', hidden for now'}.`)
            setBundles(bs => [...bs, bundle])
            setFilter(`${bundle.subject}/${bundle.study_level}`)
            setAddingBundle(false)
          }}
        />
      )}

      {adding && (
        <NewModuleForm
          instructors={instructors}
          defaultLevel={filter !== 'all' ? filter : ''}
          universityId={universityId}
          onCancel={() => setAdding(false)}
          onCreated={(course, problem) => {
            setNotice(problem || `"${course.title}" was added${course.published ? ' and is now in the store' : ', hidden for now'}.`)
            setCourses(cs => [...cs, course])
            setFilter(`${course.subject}/${course.study_level}`)
            setAdding(false)
          }}
        />
      )}

      {groups.map(g => (
        <Panel key={g.key} title={g.title}
          subtitle={`${g.courses.length} module${g.courses.length === 1 ? '' : 's'} · ${g.bundles.length} bundle${g.bundles.length === 1 ? '' : 's'}`}>
          {g.courses.length === 0 && g.bundles.length === 0 && (
            <p className="text-sm text-gray-400">Nothing on this level yet.</p>
          )}
          <div className="space-y-4">
            {g.courses.map(c => <CourseRow key={c.id} course={c} instructors={instructors} />)}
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

function CourseRow({ course, instructors }) {
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({
    title: course.title || '',
    subtitle: course.subtitle || '',
    price: course.price_egp ?? '',
    oldPrice: course.old_price_egp ?? '',
    bundlePrice: course.bundle_price_egp ?? '',
    buyUrl: course.buy_form_url || '',
    youtube: course.free_revision_youtube_url || '',
    description: course.description || '',
    icon: course.icon || '',
    topics: topicsToText(course.topics_list),
    published: !!course.published,
  })
  const [state, run, fail] = useSave()
  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }))
  const [savedTeachers, setSavedTeachers] = useState(() => (course.course_instructors || []).map(ci => ci.instructor_id))
  const [teachers, setTeachers] = useState(savedTeachers)
  const [itemList, setItemList] = useState(course.course_items || [])
  const items = [...itemList].sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0))
  const missingParts = PARTS.filter(p => !itemList.some(it => it.slug === p.slug))

  function save() {
    const price = toPrice(form.price), oldPrice = toPrice(form.oldPrice), bundlePrice = toPrice(form.bundlePrice)
    if ([price, oldPrice, bundlePrice].some(Number.isNaN)) return fail('Prices must be whole numbers.')
    if (!form.title.trim()) return fail('Add a title.')
    if (form.buyUrl.trim() && !isHttps(form.buyUrl)) return fail('The order form link must start with https://')
    if (form.youtube.trim() && !isHttps(form.youtube)) return fail('The YouTube link must start with https://')
    return run(async () => {
      const t = await saveInstructors(course.id, savedTeachers, teachers)
      if (t.error) return t
      setSavedTeachers(teachers)
      return supabase.from('courses').update({
      title: form.title.trim(),
      subtitle: form.subtitle.trim() || null,
      price_egp: price,
      old_price_egp: oldPrice,
      bundle_price_egp: bundlePrice,
      buy_form_url: form.buyUrl.trim() || null,
      free_revision_youtube_url: form.youtube.trim() || null,
      description: form.description.trim() || null,
      icon: form.icon.trim() || null,
      topics_list: textToTopics(form.topics),
      published: form.published,
    }).eq('id', course.id).select('id')
    })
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
          <Field label="Short description (shown on the store card)">
            <textarea className={inputCls} rows={2} value={form.description} onChange={set('description')} />
          </Field>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Field label="Icon on the store card"><IconPicker value={form.icon} onChange={v => setForm(f => ({ ...f, icon: v }))} /></Field>
            <Field label="Topics, one per line (the card shows the first four)">
              <textarea className={inputCls} rows={4} value={form.topics} onChange={set('topics')} />
            </Field>
          </div>
          <Field label="Taught by (shown on the store card)">
            <InstructorPicker instructors={instructors} value={teachers} onChange={setTeachers} />
          </Field>
          <div className="flex flex-wrap items-center gap-4">
            <Toggle checked={form.published} onChange={v => setForm(f => ({ ...f, published: v }))} label={form.published ? 'Shown in the store' : 'Hidden from the store'} />
            <SaveButton state={state} onClick={save} label="Save module" />
          </div>

          <div className="pt-4 border-t border-gray-100">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Parts of this module</p>
            {items.length === 0 && <p className="text-sm text-gray-400 mb-3">No tests or finals yet.</p>}
            <div className="space-y-2">
              {items.map(it => <ItemRow key={it.id} item={it} />)}
            </div>
            {missingParts.length > 0 && (
              <AddPartRow courseId={course.id} options={missingParts}
                onAdded={(it) => setItemList(list => [...list, it])} />
            )}
          </div>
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

/* Adds one missing part (Test 1, Test 2 or Final) to an existing module. */
function AddPartRow({ courseId, options, onAdded }) {
  const [slug, setSlug] = useState(options[0].slug)
  const part = options.find(o => o.slug === slug) || options[0]
  const [title, setTitle] = useState(part.label)
  const [price, setPrice] = useState('')
  const [published, setPublished] = useState(true)
  const [state, run, fail] = useSave()

  function pick(next) {
    const p = options.find(o => o.slug === next)
    if (title === part.label) setTitle(p.label)
    setSlug(next)
  }

  async function add() {
    const p = toPrice(price)
    if (p === null || Number.isNaN(p)) return fail('Add a price as a whole number.')
    if (!title.trim()) return fail('Add a title.')
    let added = null
    const ok = await run(async () => {
      const res = await supabase.from('course_items').insert({
        course_id: courseId, slug: part.slug, title: title.trim(), price_egp: p,
        order_index: part.order, published,
      }).select('id, title, slug, price_egp, published, order_index')
      added = res.data?.[0] || null
      return res
    })
    if (ok && added) onAdded(added)
  }

  return (
    <div className="mt-3 grid grid-cols-1 md:grid-cols-[140px_1fr_140px_auto_auto] items-end gap-3 rounded-xl border border-dashed border-gray-300 p-3">
      <Field label="Add a part">
        <select className={inputCls} value={slug} onChange={e => pick(e.target.value)}>
          {options.map(o => <option key={o.slug} value={o.slug}>{o.label}</option>)}
        </select>
      </Field>
      <Field label="Title"><input className={inputCls} value={title} onChange={e => setTitle(e.target.value)} /></Field>
      <Field label="Price (EGP)"><input className={inputCls} value={price} onChange={e => setPrice(e.target.value)} inputMode="numeric" /></Field>
      <div className="pb-2"><Toggle checked={published} onChange={setPublished} label={published ? 'Shown' : 'Hidden'} /></div>
      <div className="pb-0.5"><SaveButton state={state} onClick={add} label="Add part" /></div>
    </div>
  )
}

/* A brand-new module: level, title, prices, order link, its tests and finals,
   and whether students can see it yet. */
function NewModuleForm({ instructors, defaultLevel, universityId, onCancel, onCreated }) {
  const [form, setForm] = useState({
    level: defaultLevel, title: '', subtitle: '', description: '', icon: '📚', topics: '',
    price: '', oldPrice: '', bundlePrice: '', buyUrl: '', published: true,
  })
  const [parts, setParts] = useState(PARTS.map(p => ({ ...p, include: true, title: p.label, price: '' })))
  const [teachers, setTeachers] = useState([])
  const [state, run, fail] = useSave()
  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }))
  const setPart = (slug, patch) => setParts(ps => ps.map(p => (p.slug === slug ? { ...p, ...patch } : p)))

  async function create() {
    if (!form.level) return fail('Pick the level.')
    if (!form.title.trim()) return fail('Add a module title.')
    const price = toPrice(form.price), oldPrice = toPrice(form.oldPrice), bundlePrice = toPrice(form.bundlePrice)
    if ([price, oldPrice, bundlePrice].some(Number.isNaN)) return fail('Prices must be whole numbers.')
    if (form.buyUrl.trim() && !isHttps(form.buyUrl)) return fail('The order form link must start with https://')
    const chosen = parts.filter(p => p.include)
    for (const p of chosen) {
      const pp = toPrice(p.price)
      if (pp === null || Number.isNaN(pp)) return fail(`Add a whole-number price for ${p.label}.`)
      if (!p.title.trim()) return fail(`Add a title for ${p.label}.`)
    }
    const [subject, studyLevel] = form.level.split('/')

    let created = null
    const ok = await run(async () => {
      // Save it hidden first, add its parts, then show it, so students never see half a module.
      const c = await supabase.from('courses').insert({
        slug: makeSlug(form.title),
        title: form.title.trim(),
        subtitle: form.subtitle.trim() || null,
        description: form.description.trim() || null,
        icon: form.icon.trim() || null,
        topics_list: textToTopics(form.topics),
        subject,
        study_level: studyLevel,
        university_id: universityId,
        price_egp: price,
        old_price_egp: oldPrice,
        bundle_price_egp: bundlePrice,
        buy_form_url: form.buyUrl.trim() || null,
        published: false,
      }).select(COURSE_FIELDS)
      if (c.error || !c.data?.length) return c
      const row = c.data[0]

      if (teachers.length) {
        const t = await saveInstructors(row.id, [], teachers)
        if (t.error) {
          created = { ...row, course_items: [] }
          return { error: new Error(`The module was saved but hidden, and its instructors were not added: ${t.error.message}`) }
        }
      }
      const rowWithTeachers = { ...row, course_instructors: teachers.map(id => ({ instructor_id: id })) }

      let items = []
      if (chosen.length) {
        const it = await supabase.from('course_items').insert(chosen.map(p => ({
          course_id: row.id, slug: p.slug, title: p.title.trim(),
          price_egp: toPrice(p.price), order_index: p.order, published: true,
        }))).select('id, title, slug, price_egp, published, order_index')
        if (it.error) {
          created = { ...rowWithTeachers, course_items: [] }
          return { error: new Error(`The module was saved but hidden, and its tests were not added: ${it.error.message}`) }
        }
        items = it.data || []
      }

      if (form.published) {
        const u = await supabase.from('courses').update({ published: true }).eq('id', row.id).select('id')
        if (u.error || !u.data?.length) {
          created = { ...rowWithTeachers, course_items: items }
          return { error: new Error('The module was saved but is still hidden. Open it below and switch it on.') }
        }
      }
      created = { ...rowWithTeachers, published: form.published, course_items: items }
      return { data: [created] }
    })
    if (created) onCreated(created, ok ? '' : 'The module was added, but not everything saved. Open it below to finish it.')
  }

  return (
    <Panel title="Add a new module" subtitle="It shows in the store under the level you pick."
      actions={
        <button type="button" onClick={onCancel} className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-800">
          <X className="w-4 h-4" /> Cancel
        </button>
      }>
      <div className="space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Field label="Level">
            <select className={inputCls} value={form.level} onChange={set('level')}>
              <option value="">Pick a level…</option>
              {UH_SUBJECTS.flatMap(s => s.tracks.map(t => (
                <option key={`${s.id}/${t.id}`} value={`${s.id}/${t.id}`}>{s.label} · {t.label}</option>
              )))}
            </select>
          </Field>
          <Field label="Module title"><input className={inputCls} value={form.title} onChange={set('title')} placeholder="Neuroscience 2" /></Field>
          <Field label="Subtitle"><input className={inputCls} value={form.subtitle} onChange={set('subtitle')} /></Field>
        </div>
        <Field label="Short description (shown on the store card)">
          <textarea className={inputCls} rows={2} value={form.description} onChange={set('description')} />
        </Field>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Field label="Icon on the store card"><IconPicker value={form.icon} onChange={v => setForm(f => ({ ...f, icon: v }))} /></Field>
          <Field label="Topics, one per line (the card shows the first four)">
            <textarea className={inputCls} rows={4} value={form.topics} onChange={set('topics')} />
          </Field>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Field label="Price (EGP)"><input className={inputCls} value={form.price} onChange={set('price')} inputMode="numeric" /></Field>
          <Field label="Old price, shown crossed out (EGP)"><input className={inputCls} value={form.oldPrice} onChange={set('oldPrice')} inputMode="numeric" /></Field>
          <Field label="Whole-module price (EGP)"><input className={inputCls} value={form.bundlePrice} onChange={set('bundlePrice')} inputMode="numeric" /></Field>
        </div>
        <Field label="Order form link"><input className={inputCls} value={form.buyUrl} onChange={set('buyUrl')} placeholder="https://forms.gle/…" /></Field>
        <Field label="Taught by (shown on the store card)">
          <InstructorPicker instructors={instructors} value={teachers} onChange={setTeachers} />
        </Field>

        <div className="pt-2">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Tests and finals in this module</p>
          <div className="space-y-2">
            {parts.map(p => (
              <div key={p.slug} className={`grid grid-cols-1 md:grid-cols-[120px_1fr_140px] items-end gap-3 rounded-xl p-3 ${p.include ? 'bg-gray-50' : 'bg-white border border-dashed border-gray-200'}`}>
                <div className="pb-2"><Toggle checked={p.include} onChange={v => setPart(p.slug, { include: v })} label={p.label} /></div>
                <Field label="Title"><input className={inputCls} value={p.title} disabled={!p.include} onChange={e => setPart(p.slug, { title: e.target.value })} /></Field>
                <Field label="Price (EGP)"><input className={inputCls} value={p.price} disabled={!p.include} onChange={e => setPart(p.slug, { price: e.target.value })} inputMode="numeric" /></Field>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 pt-2">
          <Toggle checked={form.published} onChange={v => setForm(f => ({ ...f, published: v }))} label={form.published ? 'Show in the store now' : 'Keep hidden for now'} />
          <SaveButton state={state} onClick={create} label="Add module" />
        </div>
      </div>
    </Panel>
  )
}

/* A brand-new bundle: pick the level, then the whole modules or single
   tests and finals it includes, its name, its price and whether it shows. */
function NewBundleForm({ defaultLevel, courses, onCancel, onCreated }) {
  const [level, setLevel] = useState(defaultLevel)
  const [name, setName] = useState('')
  const [price, setPrice] = useState('')
  const [published, setPublished] = useState(true)
  const [picked, setPicked] = useState({})   // "courseId" or "courseId/itemId" → true
  const [state, run, fail] = useSave()

  const levelCourses = courses.filter(c => `${c.subject}/${c.study_level}` === level)
  const toggle = (key) => setPicked(p => ({ ...p, [key]: !p[key] }))

  const parts = []
  levelCourses.forEach(c => {
    if (picked[c.id]) parts.push({ course: c, item: null })
    ;(c.course_items || []).forEach(it => { if (picked[`${c.id}/${it.id}`] && !picked[c.id]) parts.push({ course: c, item: it }) })
  })
  const normalPrice = parts.reduce((sum, p) => sum + Number(
    p.item ? (p.item.price_egp || 0) : (p.course.bundle_price_egp || p.course.price_egp || 0)), 0)

  async function create() {
    if (!level) return fail('Pick the level.')
    if (!name.trim()) return fail('Add a bundle name.')
    const pr = toPrice(price)
    if (pr === null || Number.isNaN(pr)) return fail('Add the bundle price as a whole number.')
    if (parts.length < 2) return fail('Pick at least two modules or tests.')
    const [subject, studyLevel] = level.split('/')

    let created = null
    const ok = await run(async () => {
      // Save it hidden first, add what it includes, then show it.
      const b = await supabase.from('bundles').insert({
        name: name.trim(), subject, study_level: studyLevel, price_egp: pr, published: false,
      }).select('id, name, subject, study_level, price_egp, published')
      if (b.error || !b.data?.length) return b
      const row = b.data[0]
      const comp = await supabase.from('bundle_components').insert(parts.map(p => ({
        bundle_id: row.id, course_id: p.course.id, item_id: p.item ? p.item.id : null,
      }))).select('id')
      if (comp.error) {
        created = row
        return { error: new Error(`The bundle was saved but hidden, and its modules were not added: ${comp.error.message}`) }
      }
      if (published) {
        const u = await supabase.from('bundles').update({ published: true }).eq('id', row.id).select('id')
        if (u.error || !u.data?.length) {
          created = row
          return { error: new Error('The bundle was saved but is still hidden. Switch it on below.') }
        }
      }
      created = { ...row, published }
      return { data: [created] }
    })
    if (created) onCreated(created, ok ? '' : 'The bundle was added, but not everything saved. Check it below.')
  }

  return (
    <Panel title="Add a new bundle" subtitle="A pack of modules or tests sold together at one price."
      actions={
        <button type="button" onClick={onCancel} className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-800">
          <X className="w-4 h-4" /> Cancel
        </button>
      }>
      <div className="space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Field label="Level">
            <select className={inputCls} value={level} onChange={e => { setLevel(e.target.value); setPicked({}) }}>
              <option value="">Pick a level…</option>
              {UH_SUBJECTS.flatMap(s => s.tracks.map(t => (
                <option key={`${s.id}/${t.id}`} value={`${s.id}/${t.id}`}>{s.label} · {t.label}</option>
              )))}
            </select>
          </Field>
          <Field label="Bundle name"><input className={inputCls} value={name} onChange={e => setName(e.target.value)} placeholder="Semester 1 bundle" /></Field>
          <Field label="Bundle price (EGP)" hint={normalPrice ? `Bought one by one these cost ${normalPrice.toLocaleString()} EGP.` : undefined}>
            <input className={inputCls} value={price} onChange={e => setPrice(e.target.value)} inputMode="numeric" />
          </Field>
        </div>

        {level && (
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">What this bundle includes</p>
            {levelCourses.length === 0 && <p className="text-sm text-gray-400">No modules on this level yet. Add a module first.</p>}
            <div className="space-y-2">
              {levelCourses.map(c => (
                <div key={c.id} className="rounded-xl bg-gray-50 p-3">
                  <Toggle checked={!!picked[c.id]} onChange={() => toggle(c.id)}
                    label={<span><span className="font-semibold">{c.title}</span> · whole module{c.published ? '' : ' (hidden)'}</span>} />
                  {!picked[c.id] && (c.course_items || []).length > 0 && (
                    <div className="flex flex-wrap gap-4 mt-2 pl-12">
                      {[...c.course_items].sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0)).map(it => (
                        <Toggle key={it.id} checked={!!picked[`${c.id}/${it.id}`]} onChange={() => toggle(`${c.id}/${it.id}`)} label={it.title} />
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-4 pt-2">
          <Toggle checked={published} onChange={setPublished} label={published ? 'Show in the store now' : 'Keep hidden for now'} />
          <SaveButton state={state} onClick={create} label="Add bundle" />
        </div>
      </div>
    </Panel>
  )
}
