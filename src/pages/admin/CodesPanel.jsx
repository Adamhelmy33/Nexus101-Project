import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { Field, Panel, SaveButton, Toggle, inputCls, useSave } from './ui'

const EMPTY = { code: '', percent: 5, max_uses: '', expires: '', first: true, note: '' }
const egp = (n) => `${Number(n || 0).toLocaleString('en')} EGP`

/* Promo codes and friend codes, with what each one brought in and cost. */
export default function CodesPanel() {
  const [codes, setCodes] = useState([])
  const [uses, setUses] = useState([])
  const [form, setForm] = useState(EMPTY)
  const [state, run, fail] = useSave()
  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }))

  async function load() {
    const [c, b] = await Promise.all([
      supabase.from('promo_codes').select('*').order('created_at', { ascending: false }).limit(1000),
      supabase.from('bookings').select('code, lines, total_egp, status').order('created_at', { ascending: false }).limit(2000),
    ])
    setCodes(c.data || []); setUses(b.data || [])
  }
  useEffect(() => { load() }, [])

  const stats = (code) => {
    const v = uses.filter(b => b.code === code && b.status === 'verified')
    return { all: uses.filter(b => b.code === code && b.status !== 'problem').length, verified: v.length, money: v.reduce((s, b) => s + Number(b.total_egp), 0) }
  }
  async function add() {
    const code = form.code.trim().toUpperCase()
    const percent = Number(form.percent)
    if (!/^[A-Z0-9]{4,20}$/.test(code)) return fail('Use 4 to 20 English letters and numbers, no spaces.')
    if (!(percent > 0 && percent < 100)) return fail('Enter a percent between 1 and 99.')
    if (codes.some(c => c.code === code)) return fail('This code exists already.')
    const row = {
      code, kind: 'promo', percent, first_booking: form.first, max_uses: Number(form.max_uses) || null,
      expires_at: form.expires ? new Date(`${form.expires}T23:59:59`).toISOString() : null, note: form.note.trim() || null,
    }
    if (await run(() => supabase.from('promo_codes').insert(row).select('code'))) { setForm(EMPTY); load() }
  }
  async function toggle(c) { await supabase.from('promo_codes').update({ active: !c.active }).eq('code', c.code); load() }

  // What the calculator can't see: code, reward, feedback and hand discounts, per test.
  const given = {}
  uses.filter(b => b.status === 'verified').forEach(b => b.lines.forEach(l => {
    if (!l.source || l.source.startsWith('offer:')) return
    const k = `${l.title}: ${l.pick}`
    given[k] = (given[k] || 0) + Number(l.full) - Number(l.price)
  }))

  const Row = ({ c }) => {
    const s = stats(c.code)
    return (
      <li className="py-2.5 flex flex-wrap items-center gap-3">
        <span className="flex-1 min-w-[200px]"><span className="font-semibold text-gray-900">{c.code}</span>
          <span className="block text-xs text-gray-500">{c.kind === 'promo' ? `${c.percent}% off${c.first_booking ? ', first booking only' : ''}${c.expires_at ? `, ends ${new Date(c.expires_at).toLocaleDateString('en-GB')}` : ''}${c.max_uses ? `, ${s.all} of ${c.max_uses} used` : ''}` : c.owner_key}{c.note ? `, ${c.note}` : ''}</span></span>
        <span className="text-xs text-gray-600">{s.verified} verified, {egp(s.money)}</span>
        <Toggle checked={c.active} onChange={() => toggle(c)} label={c.active ? 'On' : 'Off'} />
      </li>
    )
  }
  const promos = codes.filter(c => c.kind === 'promo')
  const friends = codes.filter(c => c.kind === 'referral' && stats(c.code).all > 0)
  return (
    <Panel title="Codes and friend rewards" subtitle="Codes work on single modules and tests, not on bundles. A student never gets two discounts on the same item.">
      <div className="grid md:grid-cols-2 gap-8">
        <ReferralSettings />
        <div className="space-y-3">
          <p className="font-semibold text-gray-900">Make a promo code</p>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Code"><input className={`${inputCls} uppercase`} value={form.code} onChange={set('code')} placeholder="WELCOME5" /></Field>
            <Field label="Percent off"><input type="number" min="1" max="99" className={inputCls} value={form.percent} onChange={set('percent')} /></Field>
            <Field label="Last day"><input type="date" className={inputCls} value={form.expires} onChange={set('expires')} /></Field>
            <Field label="Most uses" hint="Empty means no limit."><input type="number" min="1" className={inputCls} value={form.max_uses} onChange={set('max_uses')} /></Field>
          </div>
          <Toggle checked={form.first} onChange={v => setForm(f => ({ ...f, first: v }))} label="Only for a student's first booking" />
          <Field label="Note for the team"><input className={inputCls} value={form.note} onChange={set('note')} /></Field>
          <SaveButton state={state} onClick={add} label="Add code" />
        </div>
      </div>
      <p className="font-semibold text-gray-900 mt-8">Promo codes</p>
      {promos.length ? <ul className="divide-y divide-gray-100 text-sm">{promos.map(c => <Row key={c.code} c={c} />)}</ul> : <p className="text-sm text-gray-500 mt-1">None yet.</p>}
      <p className="font-semibold text-gray-900 mt-6">Friend codes that were used</p>
      {friends.length ? <ul className="divide-y divide-gray-100 text-sm">{friends.map(c => <Row key={c.code} c={c} />)}</ul> : <p className="text-sm text-gray-500 mt-1">None yet.</p>}
      <p className="font-semibold text-gray-900 mt-6">Discounts Money main Calc doesn't know about</p>
      <p className="text-xs text-gray-500">Codes, friend rewards, feedback and hand discounts on verified bookings.</p>
      {Object.keys(given).length ? <ul className="text-sm mt-2 space-y-1">{Object.entries(given).map(([k, v]) => <li key={k} className="flex justify-between gap-4"><span>{k}</span><span className="font-semibold">{egp(v)}</span></li>)}</ul> : <p className="text-sm text-gray-500 mt-1">None yet.</p>}
    </Panel>
  )
}

function ReferralSettings() {
  const [f, setF] = useState(null)
  const [state, run, fail] = useSave()
  useEffect(() => { supabase.from('referral_settings').select('*').eq('id', 1).maybeSingle().then(({ data }) => setF(data)) }, [])
  if (!f) return <p className="text-sm text-gray-400">Loading…</p>
  const num = (k, label) => <Field label={label}><input type="number" min="1" className={inputCls} value={f[k]} onChange={e => setF(x => ({ ...x, [k]: e.target.value }))} /></Field>
  const save = () => {
    const v = Object.fromEntries(['friend_percent', 'step1_friends', 'step1_percent', 'step2_friends', 'step2_percent', 'max_off'].map(k => [k, Number(f[k])]))
    if (Object.values(v).some(n => !(n > 0)) || [v.friend_percent, v.step1_percent, v.step2_percent].some(n => n >= 100)) return fail('Check the numbers.')
    if (v.step2_friends <= v.step1_friends) return fail('The second reward needs more friends than the first.')
    run(() => supabase.from('referral_settings').update({ ...v, enabled: f.enabled }).eq('id', 1).select('id'))
  }
  return (
    <div className="space-y-3">
      <p className="font-semibold text-gray-900">Friend codes</p>
      <Toggle checked={f.enabled} onChange={v => setF(x => ({ ...x, enabled: v }))} label={f.enabled ? 'On: every student has a code in My modules' : 'Off for students'} />
      <div className="grid grid-cols-2 gap-3">
        {num('friend_percent', 'Friend gets (% off)')}{num('max_off', 'Reward limit (EGP)')}
        {num('step1_friends', 'First reward after (friends)')}{num('step1_percent', 'First reward (% off)')}
        {num('step2_friends', 'Second reward after (friends)')}{num('step2_percent', 'Second reward (% off)')}
      </div>
      <SaveButton state={state} onClick={save} />
    </div>
  )
}
