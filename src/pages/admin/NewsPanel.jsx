import { useEffect, useState } from 'react'
import { ArrowUp, Plus, Trash2, Eye, UserPlus } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { UH_SUBJECTS } from '../../data/constants'
import { cairoToday, isLive, isSafeHref, pictureOf, youtubeId } from '../../lib/news'
import { Field, Panel, SaveButton, Toggle, inputCls, isHttps, useSave } from './ui'

/* The home page news: the first live item is also the line at the top. */

const PAGES = [
  ...UH_SUBJECTS.flatMap(s => s.tracks.map(t => ({ href: `/store/uh/${s.id}/${t.id}`, label: `${s.label}, ${t.label}` }))),
  { href: '/store', label: 'The whole store' },
  { href: '/gpa-calculator', label: 'GPA calculator' },
  { href: '/team', label: 'Team' },
]
const AUDIENCES = [
  { v: '', label: 'Everyone' },
  ...UH_SUBJECTS.flatMap(s => [{ v: s.id, label: `${s.label}, every year` }, ...s.tracks.map(t => ({ v: `${s.id}/${t.id}`, label: `${s.label}, ${t.label}` }))]),
]
const blank = () => ({ title: '', body: '', button_label: 'Open', page: PAGES[0].href, link: '', image_url: '', who: '', starts_on: cairoToday(), ends_on: '', published: true })
const toForm = (n) => {
  const known = PAGES.some(p => p.href === n.href)
  return {
    title: n.title, body: n.body || '', button_label: n.button_label, page: known ? n.href : 'link', link: known ? '' : n.href,
    image_url: n.image_url || '', who: n.subject ? (n.study_level ? `${n.subject}/${n.study_level}` : n.subject) : '',
    starts_on: n.starts_on, ends_on: n.ends_on || '', published: n.published,
  }
}
function problemWith(f) {
  if (!f.title.trim()) return 'Add a headline.'
  if (!f.button_label.trim()) return 'Add the words on the button.'
  if (f.page === 'link' && !isSafeHref(f.link.trim())) return 'The link must start with https:// or be a page here such as /team'
  if (f.image_url.trim() && !isHttps(f.image_url)) return 'The picture must be an https:// link.'
  if (!f.starts_on) return 'Choose the day it starts.'
  if (f.ends_on && f.ends_on < f.starts_on) return 'The last day is before the first day.'
  return null
}
function toRow(f) {
  const [subject, level] = f.who.split('/')
  return {
    title: f.title.trim(), body: f.body.trim() || null, button_label: f.button_label.trim(),
    href: f.page === 'link' ? f.link.trim() : f.page, image_url: f.image_url.trim() || null,
    subject: subject || null, study_level: level || null,
    starts_on: f.starts_on, ends_on: f.ends_on || null, published: f.published,
  }
}

export default function NewsPanel() {
  const [rows, setRows] = useState([])
  const [counts, setCounts] = useState({})
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [adding, setAdding] = useState(false)
  const [moveState, runMove] = useSave()

  async function load() {
    const [n, c] = await Promise.all([
      supabase.from('site_news').select('*').order('position').order('created_at', { ascending: false }),
      supabase.rpc('news_signup_counts'),
    ])
    setLoadError(n.error?.message || '')
    setRows(n.data || [])
    setCounts(Object.fromEntries((c.data || []).map(r => [r.news_id, r.signups])))
    setLoading(false)
  }
  useEffect(() => { load() }, [])

  const first = Math.min(1, ...rows.map(r => r.position)) - 1
  async function toTop(id) {
    if (await runMove(() => supabase.from('site_news').update({ position: first }).eq('id', id).select('id'))) load()
  }

  if (loading) return <p className="text-sm text-gray-400">Loading the news…</p>
  const leadId = rows.find(r => isLive(r))?.id
  return (
    <Panel title="Home page news" subtitle="The first live item is also the line at the top of the home page. Signed-in students see their own major first."
      actions={!adding && (
        <button type="button" onClick={() => setAdding(true)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold text-white" style={{ background: '#0047AB' }}>
          <Plus className="w-4 h-4" /> Add news
        </button>
      )}>
      {loadError && <p className="text-sm text-red-600 mb-4">Could not load the news: {loadError}</p>}
      {moveState.status === 'error' && <p className="text-sm text-red-600 mb-4">{moveState.message}</p>}
      <div className="space-y-5">
        {adding && <NewsForm position={first} onDone={() => { setAdding(false); load() }} onCancel={() => setAdding(false)} />}
        {!rows.length && !adding && !loadError && <p className="text-sm text-gray-500">No news yet. Until you add some, the home page leads with the newest free revision.</p>}
        {rows.map(r => <NewsCard key={r.id} row={r} lead={r.id === leadId} signups={counts[r.id] || 0} onTop={() => toTop(r.id)} onChanged={load} />)}
      </div>
    </Panel>
  )
}

function statusOf(row, lead) {
  const today = cairoToday()
  if (!row.published) return ['Hidden', '#f1f5f9', '#475569']
  if (row.ends_on && row.ends_on < today) return ['Ended', '#f1f5f9', '#475569']
  if (row.starts_on > today) return [`Starts ${row.starts_on}`, '#fef9c3', '#854d0e']
  return [lead ? 'Live, shown first' : 'Live', '#dcfce7', '#15803d']
}

function NewsCard({ row, lead, signups, onTop, onChanged }) {
  const [open, setOpen] = useState(false)
  const [state, run] = useSave()
  const [label, bg, color] = statusOf(row, lead)
  async function setShown(published) {
    if (await run(() => supabase.from('site_news').update({ published }).eq('id', row.id).select('id'))) onChanged()
  }
  if (open) return <NewsForm row={row} onDone={() => { setOpen(false); onChanged() }} onCancel={() => setOpen(false)} />
  return (
    <div className="rounded-2xl border border-gray-200 p-4 sm:p-5 flex flex-wrap items-center gap-4">
      {pictureOf(row)
        ? <img src={pictureOf(row)} alt="" className="w-28 aspect-video object-cover rounded-lg bg-gray-100" />
        : <span className="w-28 aspect-video rounded-lg bg-blue-50" />}
      <div className="flex-1 basis-56 min-w-0">
        <span className="inline-block text-xs font-semibold px-2 py-0.5 rounded-md mb-1" style={{ background: bg, color }}>{label}</span>
        <p className="font-semibold text-gray-900">{row.title}</p>
        <p className="text-xs text-gray-500 flex flex-wrap gap-x-4 gap-y-1 mt-1">
          <span className="inline-flex items-center gap-1"><Eye className="w-3.5 h-3.5" /> Opened {row.opens}</span>
          <span className="inline-flex items-center gap-1"><UserPlus className="w-3.5 h-3.5" /> New accounts {signups}</span>
          <span>{row.starts_on} to {row.ends_on || 'no end date'}</span>
        </p>
        {state.status === 'error' && <p className="text-xs text-red-600 mt-1">{state.message}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Toggle checked={row.published} onChange={setShown} label={row.published ? 'Shown' : 'Hidden'} />
        <button type="button" onClick={onTop} className="inline-flex items-center gap-1 text-sm font-semibold text-blue-700 px-2 py-2"><ArrowUp className="w-4 h-4" /> Put first</button>
        <button type="button" onClick={() => setOpen(true)} className="text-sm font-semibold text-blue-700 px-2 py-2">Edit</button>
      </div>
    </div>
  )
}

function NewsForm({ row, position, onDone, onCancel }) {
  const [form, setForm] = useState(() => (row ? toForm(row) : blank()))
  const [state, run, fail] = useSave()
  const [delState, runDel] = useSave()
  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }))

  async function save() {
    const problem = problemWith(form)
    if (problem) return fail(problem)
    const data = toRow(form)
    const ok = await run(() => (row
      ? supabase.from('site_news').update(data).eq('id', row.id).select('id')
      : supabase.from('site_news').insert({ ...data, position }).select('id')))
    if (ok) onDone()
  }
  async function remove() {
    if (!window.confirm(`Delete "${row.title}" and its counts for good? To keep it for later, hide it instead.`)) return
    if (await runDel(() => supabase.from('site_news').delete().eq('id', row.id).select('id'))) onDone()
  }

  return (
    <div className="rounded-2xl border border-dashed border-blue-200 p-5 space-y-4">
      <Field label="Headline" hint={`${form.title.length} of 120`}><input className={inputCls} value={form.title} maxLength={120} onChange={set('title')} placeholder="Level 5 Physiotherapy revisions, now available" /></Field>
      <Field label="One line under it" hint={`${form.body.length} of 220`}><input className={inputCls} value={form.body} maxLength={220} onChange={set('body')} /></Field>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Field label="Where it takes the student" hint="Visitors make an account first, then land on this page.">
          <select className={inputCls} value={form.page} onChange={set('page')}>
            {PAGES.map(p => <option key={p.href} value={p.href}>{p.label}</option>)}
            <option value="link">Another link</option>
          </select>
        </Field>
        <Field label="Words on the button"><input className={inputCls} value={form.button_label} maxLength={30} onChange={set('button_label')} /></Field>
        {form.page === 'link' && <Field label="Link" hint="An outside link opens straight away, without an account." className="md:col-span-2"><input className={inputCls} value={form.link} onChange={set('link')} placeholder="https://…" /></Field>}
        <Field label="Who sees it first">
          <select className={inputCls} value={form.who} onChange={set('who')}>{AUDIENCES.map(a => <option key={a.v} value={a.v}>{a.label}</option>)}</select>
        </Field>
        <Field label="Picture" hint={youtubeId(form.image_url) ? 'Using the picture of this YouTube video.' : 'Paste a YouTube link to use its picture, or a picture link.'}>
          <input className={inputCls} value={form.image_url} onChange={set('image_url')} placeholder="https://youtu.be/…" />
        </Field>
        <Field label="First day"><input type="date" className={inputCls} value={form.starts_on} onChange={set('starts_on')} /></Field>
        <Field label="Last day" hint="Leave it empty to keep it until you hide it."><input type="date" className={inputCls} value={form.ends_on} onChange={set('ends_on')} /></Field>
      </div>
      <Toggle checked={form.published} onChange={v => setForm(f => ({ ...f, published: v }))} label={form.published ? 'Shown on the home page' : 'Hidden'} />
      <div className="flex flex-wrap items-center gap-4">
        <SaveButton state={state} onClick={save} label={row ? 'Save' : 'Add to the home page'} />
        <button type="button" onClick={onCancel} className="text-sm text-gray-500 hover:text-gray-700 py-2">Cancel</button>
        {row && <SaveButton state={delState} onClick={remove} label={<><Trash2 className="w-4 h-4" /> Delete</>} danger />}
      </div>
    </div>
  )
}
