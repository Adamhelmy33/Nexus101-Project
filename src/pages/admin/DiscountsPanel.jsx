import { useEffect, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { Field, Panel, SaveButton, Toggle, inputCls, useSave } from './ui'

const KIND = { alumni: 'Alumni', feedback: 'Feedback form', manual: 'By hand' }
const emailsIn = (text) => [...new Set((text.match(/[^\s,;<>"']+@[^\s,;<>"']+\.[a-z]{2,}/gi) || []).map(e => e.toLowerCase()))]

/* Returning-student prices. A student who bought the earlier test before gets
   the offer by themselves; the lists here are for the other discounts. */
export default function DiscountsPanel() {
  const [offers, setOffers] = useState([])
  const [people, setPeople] = useState([])
  const [find, setFind] = useState('')
  const [form, setForm] = useState({ kind: 'manual', emails: '', percent: 10, module: '', note: '' })
  const [state, run, fail] = useSave()
  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }))

  async function load() {
    const [o, p] = await Promise.all([
      supabase.from('offers').select('*').order('module').order('id'),
      supabase.from('discount_people').select('*').order('id', { ascending: false }).limit(1000),
    ])
    setOffers(o.data || []); setPeople(p.data || [])
  }
  useEffect(() => { load() }, [])

  async function add() {
    const emails = emailsIn(form.emails)
    const percent = Number(form.percent)
    if (!emails.length) return fail('Paste at least one email.')
    if (form.kind !== 'alumni' && !(percent > 0 && percent < 100)) return fail('Enter a percent between 1 and 99.')
    const have = new Set(people.filter(p => p.kind === form.kind).map(p => p.email))
    const rows = emails.filter(e => form.kind === 'manual' || !have.has(e)).map(email => ({
      kind: form.kind, email, percent: form.kind === 'alumni' ? null : percent,
      module: form.kind === 'manual' ? form.module || null : null, note: form.note.trim() || null,
    }))
    if (!rows.length) return fail('These emails are already on the list.')
    if (await run(() => supabase.from('discount_people').insert(rows).select('id'))) { setForm(f => ({ ...f, emails: '', note: '' })); load() }
  }
  async function remove(p) {
    if (!window.confirm(`Remove the discount for ${p.email}?`)) return
    await run(() => supabase.from('discount_people').delete().eq('id', p.id).select('id')); load()
  }

  const shown = people.filter(p => p.email.includes(find.trim().toLowerCase()))
  const modules = [...new Set(offers.map(o => o.module))]
  return (
    <Panel title="Discounts" subtitle="Students see their own price in the store. Only the biggest discount counts, and never on a bundle.">
      <div className="grid md:grid-cols-2 gap-8">
        <div className="space-y-3">
          <p className="font-semibold text-gray-900">Give a discount</p>
          <Field label="Type">
            <select className={inputCls} value={form.kind} onChange={set('kind')}>
              <option value="manual">By hand, for one booking</option><option value="feedback">Filled the feedback form, for one booking</option><option value="alumni">Alumni list</option>
            </select>
          </Field>
          <Field label="Student emails" hint="Paste one or many."><textarea rows={3} className={inputCls} value={form.emails} onChange={set('emails')} /></Field>
          {form.kind !== 'alumni' && <Field label="Percent off"><input type="number" min="1" max="99" className={inputCls} value={form.percent} onChange={set('percent')} /></Field>}
          {form.kind === 'manual' && <Field label="Module"><select className={inputCls} value={form.module} onChange={set('module')}><option value="">Any module</option>{modules.map(m => <option key={m}>{m}</option>)}</select></Field>}
          <Field label="Note for the team"><input className={inputCls} value={form.note} onChange={set('note')} /></Field>
          <SaveButton state={state} onClick={add} label="Add" />
        </div>
        <div className="space-y-3">
          <p className="font-semibold text-gray-900">People with a discount ({people.length})</p>
          <input className={inputCls} placeholder="Search by email" aria-label="Search by email" value={find} onChange={e => setFind(e.target.value)} />
          <ul className="max-h-72 overflow-y-auto divide-y divide-gray-100 text-sm">
            {shown.map(p => (
              <li key={p.id} className="py-2 flex items-center gap-3">
                <span className="flex-1 min-w-0"><span className="block truncate text-gray-900">{p.email}</span>
                  <span className="text-xs text-gray-500">{KIND[p.kind]}{p.percent ? `, ${p.percent}%` : ''}{p.module ? `, ${p.module}` : ''}{p.note ? `, ${p.note}` : ''}</span></span>
                <button type="button" onClick={() => remove(p)} className="p-2 rounded-lg hover:bg-red-50" aria-label={`Remove ${p.email}`}><Trash2 className="w-4 h-4 text-gray-400" /></button>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <p className="font-semibold text-gray-900 mt-8 mb-2">Offers</p>
      <ul className="divide-y divide-gray-100 text-sm">
        {offers.map(o => <OfferRow key={o.id} offer={o} />)}
      </ul>
    </Panel>
  )
}

function OfferRow({ offer: o }) {
  const [on, setOn] = useState(o.active)
  const [value, setValue] = useState(o.percent ?? o.fixed_price)
  const [state, run, fail] = useSave()
  const save = () => (Number(value) > 0 && (o.fixed_price != null || Number(value) < 100)
    ? run(() => supabase.from('offers').update({ active: on, [o.fixed_price != null ? 'fixed_price' : 'percent']: Number(value) }).eq('id', o.id).select('id'))
    : fail('Check the number.'))
  return (
    <li className="py-2 flex flex-wrap items-center gap-3">
      <span className="flex-1 min-w-[220px]"><span className="text-gray-900">{o.module}: {o.item}</span>
        <span className="block text-xs text-gray-500">{o.prior_item ? `after ${o.prior_item}` : 'for alumni'}</span></span>
      <input type="number" aria-label="Discount" className={`${inputCls} !w-24`} value={value} onChange={e => setValue(e.target.value)} />
      <span className="w-12 text-gray-500">{o.fixed_price != null ? 'EGP' : '% off'}</span>
      <Toggle checked={on} onChange={setOn} label="On" />
      <SaveButton state={state} onClick={save} />
    </li>
  )
}
