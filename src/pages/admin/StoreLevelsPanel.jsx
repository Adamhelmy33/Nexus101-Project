import { useEffect, useState } from 'react'
import { Plus, Trash2, Youtube, MessageCircle, ShoppingCart } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { UH_SUBJECTS } from '../../data/constants'
import { Field, Panel, SaveButton, Toggle, inputCls, isHttps, useSave } from './ui'

/* Store levels: show or hide a level, set its WhatsApp group link,
   and manage the free YouTube revision cards shown on it. */
export default function StoreLevelsPanel() {
  const [levels, setLevels] = useState({})      // "subject/level" → { visible, whatsapp_group_url }
  const [revisions, setRevisions] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  async function load() {
    const [sv, fr] = await Promise.all([
      supabase.from('subject_visibility').select('subject, study_level, visible, whatsapp_group_url, cart_enabled, cart_form_url, booking_on_site'),
      supabase.from('level_free_revisions').select('*').order('position').order('created_at'),
    ])
    if (sv.error || fr.error) setLoadError((sv.error || fr.error).message)
    const map = {}
    ;(sv.data || []).forEach(r => { map[`${r.subject}/${r.study_level}`] = r })
    setLevels(map)
    setRevisions(fr.data || [])
    setLoading(false)
  }
  useEffect(() => { load() }, [])

  if (loading) return <p className="text-sm text-gray-400">Loading store levels…</p>

  return (
    <div className="space-y-6">
      {loadError && <p className="text-sm text-red-600">Could not load everything: {loadError}</p>}
      {UH_SUBJECTS.map(subject => (
        <Panel key={subject.id} title={subject.label} subtitle="Each level of this subject in the store">
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            {subject.tracks.map(track => (
              <LevelCard
                key={track.id}
                subject={subject}
                track={track}
                row={levels[`${subject.id}/${track.id}`]}
                revisions={revisions.filter(r => r.subject === subject.id && r.study_level === track.id)}
                onChanged={load}
              />
            ))}
          </div>
        </Panel>
      ))}
    </div>
  )
}

function LevelCard({ subject, track, row, revisions, onChanged }) {
  const [visible, setVisible] = useState(row ? row.visible : true)
  const [link, setLink] = useState(row?.whatsapp_group_url || '')
  const [cartOn, setCartOn] = useState(!!row?.cart_enabled)
  const [cartForm, setCartForm] = useState(row?.cart_form_url || '')
  const [onSite, setOnSite] = useState(!!row?.booking_on_site)
  const [state, run, fail] = useSave()

  function save() {
    const url = link.trim()
    const form = cartForm.trim()
    if (url && !isHttps(url)) return fail('The WhatsApp link must start with https://')
    if (form && !isHttps(form)) return fail('The cart form link must start with https://')
    if (onSite && !cartOn) return fail('Turn the cart on to take bookings on the website.')
    if (cartOn && !onSite && !form) return fail('Add the cart order form link before turning the cart on.')
    return run(() => supabase.from('subject_visibility').upsert({
      subject: subject.id,
      study_level: track.id,
      visible,
      whatsapp_group_url: url || null,
      cart_enabled: cartOn,
      cart_form_url: form || null,
      booking_on_site: onSite,
    }).select('subject'))
  }

  return (
    <div className="rounded-2xl border border-gray-200 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-semibold text-gray-900">{subject.label} · {track.label}</p>
          <p className="text-xs text-gray-400">/store/uh/{subject.id}/{track.id}</p>
        </div>
        <Toggle checked={visible} onChange={setVisible} label={visible ? 'Shown in the store' : 'Hidden from the store'} />
      </div>

      <Field label="WhatsApp group link" hint="Students see a pop-up with this link when they open the level. Leave it empty for no pop-up.">
        <div className="relative">
          <MessageCircle className="w-4 h-4 text-emerald-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input className={`${inputCls} pl-9`} value={link} onChange={e => setLink(e.target.value)} placeholder="https://chat.whatsapp.com/…" />
        </div>
      </Field>
      <div className="rounded-xl bg-gray-50 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider flex items-center gap-1.5">
            <ShoppingCart className="w-4 h-4 text-blue-600" /> Cart
          </p>
          <Toggle checked={cartOn} onChange={setCartOn} label={cartOn ? 'Cart on for this level' : 'Cart off'} />
        </div>
        <Toggle checked={onSite} onChange={setOnSite} label={onSite ? 'Students book on the website' : 'Students book in the Google form'} />
        <Field label="Cart order form link" hint="Used when students book in the Google form. Students who check out a cart on this level go to this Google form, with their picks already ticked. A new form link opens the form without ticks until it is matched again.">
          <input className={inputCls} value={cartForm} onChange={e => setCartForm(e.target.value)} placeholder="https://forms.gle/…" />
        </Field>
      </div>
      <SaveButton state={state} onClick={save} label="Save level" />

      <div className="pt-4 border-t border-gray-100 space-y-3">
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider flex items-center gap-1.5">
          <Youtube className="w-4 h-4 text-red-500" /> Free revision videos
        </p>
        {revisions.length === 0 && <p className="text-xs text-gray-400">No free videos on this level.</p>}
        {revisions.map(r => <RevisionRow key={r.id} revision={r} onChanged={onChanged} />)}
        <NewRevision subjectId={subject.id} levelId={track.id} nextPosition={revisions.length + 1} onChanged={onChanged} />
      </div>
    </div>
  )
}

function RevisionRow({ revision, onChanged }) {
  const [form, setForm] = useState({
    title: revision.title, subtitle: revision.subtitle || '', href: revision.href,
    position: String(revision.position ?? 0), published: revision.published,
  })
  const [state, run, fail] = useSave()
  const [delState, runDel] = useSave()
  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }))

  function save() {
    if (!form.title.trim()) return fail('Add a title.')
    if (!isHttps(form.href)) return fail('The link must start with https://')
    return run(() => supabase.from('level_free_revisions').update({
      title: form.title.trim(),
      subtitle: form.subtitle.trim() || null,
      href: form.href.trim(),
      position: Number(form.position) || 0,
      published: form.published,
    }).eq('id', revision.id).select('id'))
  }
  async function remove() {
    if (!window.confirm(`Delete "${revision.title}" from the store?`)) return
    if (await runDel(() => supabase.from('level_free_revisions').delete().eq('id', revision.id).select('id'))) onChanged()
  }

  return (
    <div className="rounded-xl bg-gray-50 p-4 space-y-3">
      <Field label="Title (as on YouTube)"><input className={inputCls} value={form.title} onChange={set('title')} /></Field>
      <div className="grid grid-cols-1 md:grid-cols-[1fr_1fr_90px] gap-3">
        <Field label="Line under the title"><input className={inputCls} value={form.subtitle} onChange={set('subtitle')} /></Field>
        <Field label="YouTube link"><input className={inputCls} value={form.href} onChange={set('href')} /></Field>
        <Field label="Order"><input className={inputCls} value={form.position} onChange={set('position')} inputMode="numeric" /></Field>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <Toggle checked={form.published} onChange={v => setForm(f => ({ ...f, published: v }))} label={form.published ? 'Shown' : 'Hidden'} />
        <SaveButton state={state} onClick={save} />
        <SaveButton state={delState} onClick={remove} label={<><Trash2 className="w-4 h-4" /> Delete</>} danger />
      </div>
    </div>
  )
}

function NewRevision({ subjectId, levelId, nextPosition, onChanged }) {
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ title: '', subtitle: 'Free revision on our YouTube channel', href: '' })
  const [state, run, fail] = useSave()
  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }))

  async function add() {
    if (!form.title.trim()) return fail('Add a title.')
    if (!isHttps(form.href)) return fail('The link must start with https://')
    const ok = await run(() => supabase.from('level_free_revisions').insert({
      subject: subjectId, study_level: levelId,
      title: form.title.trim(), subtitle: form.subtitle.trim() || null,
      href: form.href.trim(), position: nextPosition,
    }).select('id'))
    if (ok) { setForm({ title: '', subtitle: 'Free revision on our YouTube channel', href: '' }); setOpen(false); onChanged() }
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:text-blue-800">
        <Plus className="w-4 h-4" /> Add a free video
      </button>
    )
  }
  return (
    <div className="rounded-xl border border-dashed border-blue-200 p-4 space-y-3">
      <Field label="Title (as on YouTube)"><input className={inputCls} value={form.title} onChange={set('title')} /></Field>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <Field label="Line under the title"><input className={inputCls} value={form.subtitle} onChange={set('subtitle')} /></Field>
        <Field label="YouTube link"><input className={inputCls} value={form.href} onChange={set('href')} placeholder="https://youtu.be/…" /></Field>
      </div>
      <div className="flex items-center gap-3">
        <SaveButton state={state} onClick={add} label="Add video" />
        <button type="button" onClick={() => setOpen(false)} className="text-sm text-gray-500 hover:text-gray-700">Cancel</button>
      </div>
    </div>
  )
}
