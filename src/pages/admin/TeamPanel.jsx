import { useEffect, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { Field, Panel, SaveButton, Toggle, inputCls, isHttps, useSave } from './ui'

const initialsOf = (name) => name.trim().split(/\s+/).map(w => w[0] || '').join('').slice(0, 2).toUpperCase()
const slugOf = (name) => name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'instructor'

/* Instructors on the Team page: details, photo, order, shown or hidden. */
export default function TeamPanel() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  async function load() {
    const { data, error } = await supabase
      .from('instructors')
      .select('id, slug, name, role, subject, bio, photo, photo_url, initials, visible, position, created_at')
      .order('position', { ascending: true, nullsFirst: false })
      .order('created_at')
    if (error) setLoadError(error.message)
    setRows(data || [])
    setLoading(false)
  }
  useEffect(() => { load() }, [])

  if (loading) return <p className="text-sm text-gray-400">Loading the team…</p>

  return (
    <div className="space-y-6">
      {loadError && <p className="text-sm text-red-600">Could not load the team: {loadError}</p>}
      <Panel title="Instructors" subtitle={`${rows.filter(r => r.visible !== false).length} shown on the Team page, ${rows.length} in total`}>
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {rows.map(r => <InstructorCard key={r.id} row={r} onChanged={load} />)}
        </div>
        <div className="mt-6">
          <NewInstructor existingSlugs={rows.map(r => r.slug)} nextPosition={rows.length + 1} onChanged={load} />
        </div>
      </Panel>
    </div>
  )
}

function InstructorCard({ row, onChanged }) {
  const [form, setForm] = useState({
    name: row.name || '', role: row.role || '', subject: row.subject || '', bio: row.bio || '',
    photo: row.photo_url || row.photo || '', position: row.position ?? '', visible: row.visible !== false,
  })
  const [state, run, fail] = useSave()
  const [delState, runDel] = useSave()
  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }))

  function save() {
    if (!form.name.trim()) return fail('Add a name.')
    if (form.photo.trim() && !isHttps(form.photo) && !form.photo.trim().startsWith('/')) {
      return fail('The photo must be an https:// link or a site path like /instructors/name.jpg')
    }
    const pos = String(form.position).trim()
    if (pos && !/^\d+$/.test(pos)) return fail('The order must be a whole number.')
    return run(() => supabase.from('instructors').update({
      name: form.name.trim(),
      initials: initialsOf(form.name),
      role: form.role.trim() || null,
      subject: form.subject.trim() || null,
      bio: form.bio.trim() || null,
      photo_url: form.photo.trim() || null,
      position: pos ? Number(pos) : null,
      visible: form.visible,
    }).eq('id', row.id).select('id'))
  }
  async function remove() {
    if (!window.confirm(`Remove ${row.name} from the team for good? To keep them for later, switch them to Hidden instead.`)) return
    if (await runDel(() => supabase.from('instructors').delete().eq('id', row.id).select('id'))) onChanged()
  }

  return (
    <div className="rounded-2xl border border-gray-200 p-5 space-y-3">
      <div className="flex items-center gap-4">
        {form.photo
          ? <img src={form.photo} alt="" className="w-14 h-14 rounded-full object-cover bg-gray-100" />
          : <span className="w-14 h-14 rounded-full bg-blue-50 text-blue-700 font-bold flex items-center justify-center">{initialsOf(form.name || '?')}</span>}
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-gray-900 truncate">{form.name || 'No name'}</p>
          <p className="text-xs text-gray-400 truncate">{form.role}</p>
        </div>
        <Toggle checked={form.visible} onChange={v => setForm(f => ({ ...f, visible: v }))} label={form.visible ? 'Shown' : 'Hidden'} />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <Field label="Name"><input className={inputCls} value={form.name} onChange={set('name')} /></Field>
        <Field label="Role"><input className={inputCls} value={form.role} onChange={set('role')} placeholder="Neuroscience 2 Instructor" /></Field>
        <Field label="Subject line"><input className={inputCls} value={form.subject} onChange={set('subject')} /></Field>
        <Field label="Order on the page" hint="1 shows first."><input className={inputCls} value={form.position} onChange={set('position')} inputMode="numeric" /></Field>
      </div>
      <Field label="Photo link" hint="An https:// image link, or a path already on the site such as /instructors/name.jpg">
        <input className={inputCls} value={form.photo} onChange={set('photo')} />
      </Field>
      <Field label="Bio"><textarea className={`${inputCls} min-h-[80px]`} value={form.bio} onChange={set('bio')} /></Field>
      <div className="flex flex-wrap items-center gap-4">
        <SaveButton state={state} onClick={save} />
        <SaveButton state={delState} onClick={remove} label={<><Trash2 className="w-4 h-4" /> Remove</>} danger />
      </div>
    </div>
  )
}

function NewInstructor({ existingSlugs, nextPosition, onChanged }) {
  const blank = { name: '', role: '', subject: '', bio: '', photo: '' }
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(blank)
  const [state, run, fail] = useSave()
  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }))

  async function add() {
    if (!form.name.trim()) return fail('Add a name.')
    if (form.photo.trim() && !isHttps(form.photo) && !form.photo.trim().startsWith('/')) {
      return fail('The photo must be an https:// link or a site path like /instructors/name.jpg')
    }
    let slug = slugOf(form.name)
    for (let n = 2; existingSlugs.includes(slug); n++) slug = `${slugOf(form.name)}-${n}`
    const ok = await run(() => supabase.from('instructors').insert({
      slug,
      name: form.name.trim(),
      initials: initialsOf(form.name),
      role: form.role.trim() || null,
      subject: form.subject.trim() || null,
      bio: form.bio.trim() || null,
      photo_url: form.photo.trim() || null,
      position: nextPosition,
      visible: true,
    }).select('id'))
    if (ok) { setForm(blank); setOpen(false); onChanged() }
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:text-blue-800">
        <Plus className="w-4 h-4" /> Add an instructor
      </button>
    )
  }
  return (
    <div className="rounded-2xl border border-dashed border-blue-200 p-5 space-y-3 max-w-3xl">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <Field label="Name"><input className={inputCls} value={form.name} onChange={set('name')} /></Field>
        <Field label="Role"><input className={inputCls} value={form.role} onChange={set('role')} /></Field>
        <Field label="Subject line"><input className={inputCls} value={form.subject} onChange={set('subject')} /></Field>
        <Field label="Photo link"><input className={inputCls} value={form.photo} onChange={set('photo')} /></Field>
      </div>
      <Field label="Bio"><textarea className={`${inputCls} min-h-[80px]`} value={form.bio} onChange={set('bio')} /></Field>
      <div className="flex items-center gap-3">
        <SaveButton state={state} onClick={add} label="Add instructor" />
        <button type="button" onClick={() => setOpen(false)} className="text-sm text-gray-500 hover:text-gray-700">Cancel</button>
      </div>
    </div>
  )
}
