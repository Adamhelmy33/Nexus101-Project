import { useState } from 'react'
import { Check, Loader2, AlertCircle } from 'lucide-react'

/* Small shared pieces for the admin content panels. */

export const inputCls =
  'w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 ' +
  'focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-400 disabled:bg-gray-50'

export function Field({ label, hint, children, className = '' }) {
  return (
    <label className={`block ${className}`}>
      <span className="block text-xs font-semibold text-gray-500 mb-1">{label}</span>
      {children}
      {hint && <span className="block text-[11px] text-gray-400 mt-1">{hint}</span>}
    </label>
  )
}

export function Toggle({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="inline-flex items-center gap-2 text-sm text-gray-700"
    >
      <span className={`relative inline-block w-10 h-6 rounded-full transition-colors ${checked ? 'bg-emerald-500' : 'bg-gray-300'}`}>
        <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${checked ? 'left-[18px]' : 'left-0.5'}`} />
      </span>
      {label}
    </button>
  )
}

export function Panel({ title, subtitle, actions, children }) {
  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
      <div className="px-6 py-4 flex flex-wrap items-center justify-between gap-3" style={{ borderBottom: '1px solid #f1f5f9' }}>
        <div>
          <h3 className="font-bold text-gray-900" style={{ fontFamily: 'Playfair Display, serif' }}>{title}</h3>
          {subtitle && <p className="text-xs text-gray-400 mt-0.5">{subtitle}</p>}
        </div>
        {actions}
      </div>
      <div className="p-6">{children}</div>
    </div>
  )
}

/* Save button with its own status: idle → saving → saved / error message. */
export function useSave() {
  const [state, setState] = useState({ status: 'idle', message: '' })
  async function run(fn) {
    setState({ status: 'saving', message: '' })
    try {
      const { data, error } = (await fn()) || {}
      if (error) throw error
      // Row-level security turns a write that isn't allowed into "0 rows", not an error.
      if (Array.isArray(data) && data.length === 0) throw new Error('Not saved. Sign in with an admin account.')
      setState({ status: 'saved', message: '' })
      setTimeout(() => setState(s => (s.status === 'saved' ? { status: 'idle', message: '' } : s)), 2500)
      return true
    } catch (err) {
      setState({ status: 'error', message: err?.message || 'Could not save.' })
      return false
    }
  }
  return [state, run, (message) => setState({ status: 'error', message })]
}

export function SaveButton({ state, onClick, label = 'Save', danger = false, disabled = false }) {
  const busy = state.status === 'saving'
  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={onClick}
        disabled={busy || disabled}
        className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition-colors disabled:opacity-50 ${
          danger ? 'bg-red-50 text-red-700 hover:bg-red-100 border border-red-200' : 'bg-primary text-white hover:opacity-90'
        }`}
        style={danger ? undefined : { background: '#0047AB' }}
      >
        {busy && <Loader2 className="w-4 h-4 animate-spin" />}
        {label}
      </button>
      {state.status === 'saved' && (
        <span className="inline-flex items-center gap-1 text-xs text-emerald-600"><Check className="w-3.5 h-3.5" /> Saved</span>
      )}
      {state.status === 'error' && (
        <span className="inline-flex items-center gap-1 text-xs text-red-600"><AlertCircle className="w-3.5 h-3.5" /> {state.message}</span>
      )}
    </span>
  )
}

export const isHttps = (v) => /^https:\/\/\S+$/.test((v || '').trim())

/* '' → null, otherwise a whole number ≥ 0, or NaN when the text isn't one. */
export function toPrice(v) {
  const t = String(v ?? '').trim()
  if (t === '') return null
  return /^\d+$/.test(t) ? Number(t) : NaN
}
