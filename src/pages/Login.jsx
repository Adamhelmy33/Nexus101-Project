import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Mail, Lock, User, ArrowRight, AlertCircle, Eye, EyeOff,
  Phone, HelpCircle, GraduationCap, BookOpen, RotateCcw, Layers, ChevronDown,
} from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import Logo from '../components/Logo'
import { PageScene } from '../components/PageScene'
import { SCHOOLS, PROGRAMMES, OTHER_PROGRAMME, levelsFor, storePathFor, nexusTrack } from '../data/programmes'
import { UH_SUBJECTS } from '../data/constants'
import { checkGmail, normalisePhone } from '../lib/validate'
import { newsSignup } from '../lib/news'
import { resendCode, sendResetCode } from '../lib/auth'

const INITIAL_FORM = {
  email: '',
  password: '',
  name: '',
  whatsappNumber: '',
  isReturningStudent: '',
  referralSource: '',
  referralSourceOther: '',
  highSchoolSystem: '',
  highSchoolSystemOther: '',
  programme: '',
  programmeOther: '',
  level: '',
  acceptedPolicies: false,
}

/* What the visitor was opening when we asked for an account, in their words. */
function placeName(path) {
  const [, area, , subject, track] = (path || '').split(/[?#]/)[0].split('/')
  if (area !== 'store') return area === 'module' ? 'this module' : null
  const s = UH_SUBJECTS.find(x => x.id === subject)
  const t = s?.tracks.find(x => x.id === track)
  return s ? (t ? `${s.label} ${t.label}` : s.label) : null
}

/* Has anyone signed in on this device before? First-time visitors start on "Create Account". */
const KNOWN_KEY = 'nexus-has-account'
const knownDevice = () => { try { return localStorage.getItem(KNOWN_KEY) === '1' } catch { return false } }

export default function Login() {
  const location = useLocation()
  // Students sent here from the GPA calculator see a short note and land back on it afterwards.
  const fromState = location.state?.from
  const fromGpa = typeof fromState === 'string' && fromState.startsWith('/gpa-calculator')
  const [mode, setMode] = useState(() => (
    location.state?.mode === 'register' || (fromState && !knownDevice()) ? 'register' : 'login'
  )) // 'login' | 'register'
  const place = typeof fromState === 'string' ? placeName(fromState) : null
  const [form, setForm] = useState(INITIAL_FORM)
  const page = useRef(null)
  // The picture behind the form follows the page they came for, then the major they pick.
  const programmeMajor = nexusTrack(form.programme, form.level || 'level-4').subject || (/\/(engineering|physiotherapy|pharmacy)/.exec(typeof fromState === 'string' ? fromState : '')?.[1])
  const [error, setError] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [busy, setBusy] = useState(false)

  // The address waiting for its emailed code, and whether it is a new account.
  const [pending, setPending] = useState(null)

  const [forgot, setForgot] = useState(false)

  const { login, register, confirmEmail, resetPassword } = useAuth()
  const navigate = useNavigate()
  // If they have to confirm their email first, remember the calculator for their next sign-in.
  let savedReturn = null
  try { savedReturn = sessionStorage.getItem('nexus-return-to') } catch { /* storage blocked */ }
  if (fromGpa) { try { sessionStorage.setItem('nexus-return-to', fromState) } catch { /* ignore */ } }
  const redirectTo = fromState || savedReturn || '/my-modules'

  const set = (k, v) => { setForm(f => ({ ...f, [k]: v })); setError('') }

  const setReferralSource = (val) => {
    setForm(f => ({
      ...f,
      referralSource: val,
      referralSourceOther: val === 'other' ? f.referralSourceOther : '',
    }))
    setError('')
  }

  const setHighSchoolSystem = (val) => {
    setForm(f => ({
      ...f,
      highSchoolSystem: val,
      highSchoolSystemOther: val === 'other' ? f.highSchoolSystemOther : '',
    }))
    setError('')
  }

  // Changing the major clears a year that the new major doesn't have.
  const setProgramme = (val) => {
    setForm(f => ({
      ...f,
      programme: val,
      programmeOther: val === OTHER_PROGRAMME ? f.programmeOther : '',
      level: levelsFor(val).some(o => o.id === f.level) ? f.level : '',
    }))
    setError('')
  }

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')

    if (mode === 'register') {
      if (!form.name.trim()) {
        setError('Please enter your full name.')
        setBusy(false)
        return
      }
      const emailCheck = checkGmail(form.email)
      if (!emailCheck.ok) {
        setError(emailCheck.error)
        setBusy(false)
        return
      }
      const phoneCheck = normalisePhone(form.whatsappNumber)
      if (!phoneCheck.ok) {
        setError(phoneCheck.error)
        setBusy(false)
        return
      }
      if (!form.password || form.password.length < 8) {
        setError('Password must be at least 8 characters.')
        setBusy(false)
        return
      }
      if (!form.isReturningStudent) {
        setError('Please select whether you are a returning student.')
        setBusy(false)
        return
      }
      if (!form.referralSource) {
        setError('Please select how you heard about us.')
        setBusy(false)
        return
      }
      if (form.referralSource === 'other' && !form.referralSourceOther.trim()) {
        setError('Please specify how you heard about us.')
        setBusy(false)
        return
      }
      if (!form.highSchoolSystem) {
        setError('Please select your high school system.')
        setBusy(false)
        return
      }
      if (form.highSchoolSystem === 'other' && !form.highSchoolSystemOther.trim()) {
        setError('Please specify your high school system.')
        setBusy(false)
        return
      }
      if (!form.programme) {
        setError('Please choose your major.')
        setBusy(false)
        return
      }
      if (form.programme === OTHER_PROGRAMME && !form.programmeOther.trim()) {
        setError('Please type your major.')
        setBusy(false)
        return
      }
      if (!form.level) {
        setError('Please choose your year.')
        setBusy(false)
        return
      }
      if (!form.acceptedPolicies) {
        setError('Please agree to the Terms and Conditions and the Privacy Policy.')
        setBusy(false)
        return
      }
    }

    const payload = mode === 'register'
      ? {
          ...form,
          referralSource: form.referralSource === 'other'
            ? `Other: ${form.referralSourceOther.trim()}`
            : form.referralSource,
          highSchoolSystem: form.highSchoolSystem === 'other'
            ? `Other: ${form.highSchoolSystemOther.trim()}`
            : form.highSchoolSystem,
          programme: form.programme === OTHER_PROGRAMME
            ? `Other: ${form.programmeOther.trim().slice(0, 100)}`
            : form.programme,
        }
      : form

    let res
    try {
      res = mode === 'login'
        ? await login(form.email, form.password)
        : await register(payload)
    } catch (err) {
      console.warn('[Login] submit threw:', err)
      setBusy(false)
      setError('Something went wrong. Please try again.')
      return
    } finally {
      setBusy(false)
    }

    if (res?.needsConfirmation) {
      const email = form.email.toLowerCase().trim().replace(/@googlemail\.com$/, '@gmail.com')
      // Someone coming back to finish: their first code has probably expired.
      if (mode === 'login') resendCode(email)
      setPending({ email })
      return
    }
    if (!res?.ok) { setError(res?.error || 'Login failed.'); return }
    enter(res.user, mode === 'register')
  }

  const enter = (user, isNew) => {

    try { sessionStorage.removeItem('nexus-return-to') } catch { /* ignore */ }
    try { localStorage.setItem(KNOWN_KEY, '1') } catch { /* ignore */ }
    if (isNew) newsSignup()

    // Admin → admin dashboard, everyone else → wherever they came from
    // A new student with no page to return to lands on their own level's store page.
    const ownLevel = isNew && (!fromState || fromState === '/store' || fromState === '/my-modules') && !savedReturn
      ? storePathFor(form.programme, form.level)
      : null
    if (user.isAdmin) navigate('/admin-nexus', { replace: true })
    else navigate(ownLevel || redirectTo, { replace: true })
  }

  return (
    <div
      ref={page}
      className="min-h-screen flex items-center justify-center px-4 py-12 relative overflow-hidden"
      style={{ background: 'linear-gradient(135deg, #0a1628 0%, #003380 60%, #0047AB 100%)' }}
    >
      <PageScene major={programmeMajor} tapOn={page} shade="rgba(10,22,40,0.45)" />

      <motion.div
        data-still
        initial={{ opacity: 0, y: 20, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className={`w-full relative z-10 transition-all duration-300 ${mode === 'register' ? 'max-w-xl' : 'max-w-md'}`}
      >
        {/* Logo */}
        <div className="text-center mb-6">
          <Link to="/" className="inline-block">
            <Logo variant="white" height={40} />
          </Link>
        </div>

        <div style={{ background: "rgba(244,248,255,0.96)" }} className="glass-light rounded-3xl p-6 sm:p-8 shadow-2xl" style={{ border: '1px solid rgba(255,255,255,0.2)' }}>
          {pending ? (
            <CodeStep email={pending.email} place={place} confirm={confirmEmail}
              onDone={user => enter(user, true)} onBack={() => { setPending(null); setError('') }} />
          ) : forgot ? (
            <ResetStep start={form.email} reset={resetPassword} onDone={user => enter(user, false)} onBack={() => { setForgot(false); setError('') }} />
          ) : (<>
          {/* Mode tabs */}
          <div className="flex p-1 rounded-xl mb-6" style={{ background: '#f1f5f9' }}>
            {['login', 'register'].map(m => (
              <button
                key={m}
                type="button"
                onClick={() => { setMode(m); setError('') }}
                className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-all ${
                  mode === m
                    ? 'bg-white text-primary shadow'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                {m === 'login' ? 'Sign In' : 'Create Account'}
              </button>
            ))}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={mode}
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.2 }}
            >
              <h1 className="text-2xl font-bold text-gray-900 mb-1" style={{ fontFamily: 'Playfair Display, serif' }}>
                {mode === 'login' ? 'Welcome back' : 'Create your account'}
              </h1>
              <p className="text-sm text-gray-500 mb-6">
                {mode === 'login'
                  ? 'Sign in to access your purchased revision modules.'
                  : 'Fill in your details to create your Nexus 101 student profile.'}
              </p>

              {typeof fromState === 'string' && fromState.startsWith('/book/') && (
                <div className="mb-5 p-3 rounded-xl text-sm" style={{ background: '#eff6ff', color: '#1e3a8a', border: '1px solid #bfdbfe' }}>
                  Sign in to finish your booking. Your cart is saved.
                </div>
              )}
              {place && (
                <div className="mb-5 p-3 rounded-xl text-sm" style={{ background: '#eff6ff', color: '#1e3a8a', border: '1px solid #bfdbfe' }}>
                  {mode === 'login' ? (
                    <>
                      Sign in to open <strong>{place}</strong>. First time here?{' '}
                      <button type="button" onClick={() => { setMode('register'); setError('') }} className="font-semibold underline">Create a free account</button>.
                    </>
                  ) : (
                    <>Create a free account and <strong>{place}</strong> opens straight away. Have one already?{' '}
                      <button type="button" onClick={() => { setMode('login'); setError('') }} className="font-semibold underline">Sign in</button>.
                    </>
                  )}
                </div>
              )}
              {fromGpa && (
                <div className="mb-5 p-3 rounded-xl text-sm" style={{ background: '#eff6ff', color: '#1e3a8a', border: '1px solid #bfdbfe' }}>
                  {mode === 'login' ? (
                    <>
                      The GPA calculator is free for Nexus 101 members. Sign in to open it, or{' '}
                      <button type="button" onClick={() => { setMode('register'); setError('') }} className="font-semibold underline">
                        create a free account
                      </button>.
                    </>
                  ) : (
                    <>Create a free account and you'll go straight to the GPA calculator.</>
                  )}
                </div>
              )}

              <form onSubmit={submit} className="flex flex-col gap-4">
                {mode === 'register' && (
                  <Field icon={User} label="Full name">
                    <input
                      type="text"
                      value={form.name}
                      onChange={e => set('name', e.target.value)}
                      placeholder="Ahmed Mohamed"
                      className={inputClass}
                      autoComplete="name"
                    />
                  </Field>
                )}

                <Field icon={Mail} label="Email address" sublabel={mode === 'register' ? '(Gmail only, ends in @gmail.com)' : ''}>
                  <input
                    type="email"
                    value={form.email}
                    onChange={e => set('email', e.target.value)}
                    placeholder="you@gmail.com"
                    className={inputClass}
                    autoComplete="email"
                  />
                </Field>

                {mode === 'register' && (
                  <Field icon={Phone} label="WhatsApp number" sublabel="(11 digits, e.g. 01012345678)">
                    <input
                      type="tel"
                      inputMode="tel"
                      value={form.whatsappNumber}
                      onChange={e => set('whatsappNumber', e.target.value)}
                      placeholder="01012345678"
                      className={inputClass}
                      autoComplete="tel"
                    />
                    <span className="text-xs text-gray-500">Outside Egypt? Start with + and your country code.</span>
                  </Field>
                )}

                <Field icon={Lock} label="Password">
                  <div className="relative">
                    <input
                      type={showPw ? 'text' : 'password'}
                      value={form.password}
                      onChange={e => set('password', e.target.value)}
                      placeholder={mode === 'register' ? 'At least 8 characters' : '••••••••'}
                      className={inputClass + ' pr-12'}
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPw(s => !s)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    >
                      {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </Field>

                {mode === 'register' && (
                  <>
                    <RadioField
                      icon={RotateCcw}
                      label="Have you subscribed to a Nexus 101 revision before?"
                      name="isReturningStudent"
                      selected={form.isReturningStudent}
                      onChange={val => set('isReturningStudent', val)}
                      options={[
                        { value: 'yes', label: 'Yes, returning student' },
                        { value: 'no', label: 'No, first time' },
                      ]}
                    />

                    <RadioField
                      icon={HelpCircle}
                      label="How did you hear about us?"
                      name="referralSource"
                      selected={form.referralSource}
                      onChange={setReferralSource}
                      options={[
                        { value: 'friend_referral', label: 'Friend / Referral' },
                        { value: 'whatsapp_group', label: 'WhatsApp Group' },
                        { value: 'whatsapp_approach', label: 'WhatsApp approach' },
                        { value: 'instagram', label: 'Instagram' },
                        { value: 'email', label: 'Email' },
                        { value: 'other', label: 'Other' },
                      ]}
                      otherValue={form.referralSourceOther}
                      onOtherChange={val => set('referralSourceOther', val)}
                      otherPlaceholder="Please specify where you heard about us..."
                    />

                    <SelectField
                      icon={GraduationCap}
                      label="High school system"
                      value={form.highSchoolSystem}
                      onChange={setHighSchoolSystem}
                      placeholder="Choose your high school system"
                      otherValue={form.highSchoolSystemOther}
                      onOtherChange={val => set('highSchoolSystemOther', val)}
                      otherPlaceholder="Type your high school system"
                    >
                      <option value="igcse">IGCSE</option>
                      <option value="american">American</option>
                      <option value="thanweya_amma">Thanweya Amma</option>
                      <option value="ib">IB</option>
                      <option value="stem">STEM</option>
                      <option value="other">Other</option>
                    </SelectField>

                    <SelectField
                      icon={BookOpen}
                      label="Your major"
                      sublabel="University of Hertfordshire (GAF)"
                      value={form.programme}
                      onChange={setProgramme}
                      placeholder="Choose your major"
                      otherTrigger={OTHER_PROGRAMME}
                      otherValue={form.programmeOther}
                      onOtherChange={val => set('programmeOther', val)}
                      otherPlaceholder="Type your major"
                    >
                      {SCHOOLS.map(school => (
                        <optgroup key={school.id} label={school.name}>
                          {PROGRAMMES.filter(p => p.school === school.id).map(p => (
                            <option key={p.id} value={p.id}>{p.name}</option>
                          ))}
                        </optgroup>
                      ))}
                      <option value={OTHER_PROGRAMME}>My major isn't listed</option>
                    </SelectField>

                    <SelectField
                      icon={Layers}
                      label="Your year"
                      value={form.level}
                      onChange={val => set('level', val)}
                      placeholder={form.programme ? 'Choose your year' : 'Choose your major first'}
                      disabled={!form.programme}
                    >
                      {levelsFor(form.programme).map(o => (
                        <option key={o.id} value={o.id}>{o.label}</option>
                      ))}
                    </SelectField>

                    <label className="flex items-start gap-2.5 text-xs text-gray-600 leading-relaxed cursor-pointer mt-1">
                      <input
                        type="checkbox"
                        checked={form.acceptedPolicies}
                        onChange={e => set('acceptedPolicies', e.target.checked)}
                        className="mt-0.5 w-4 h-4 rounded border-gray-300 accent-[#0047AB] flex-shrink-0"
                      />
                      <span>
                        I agree to the{' '}
                        <a href="/terms" target="_blank" rel="noopener noreferrer" className="text-primary font-semibold hover:underline">Terms and Conditions</a>
                        {' '}and the{' '}
                        <a href="/privacy" target="_blank" rel="noopener noreferrer" className="text-primary font-semibold hover:underline">Privacy Policy</a>,
                        and I agree that Nexus 101 uses my details as the Privacy Policy explains, including contacting me on WhatsApp about my orders.
                      </span>
                    </label>
                  </>
                )}

                {error && (
                  <div className="flex items-start gap-2 p-3 rounded-xl text-sm mt-1" style={{ background: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca' }}>
                    <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                    {error}
                  </div>
                )}

                {mode === 'login' && (
                  <button type="button" onClick={() => setForgot(true)} className="self-start py-1 text-sm font-semibold text-primary">Forgot your password?</button>
                )}

                <button type="submit" disabled={busy} className="btn-primary justify-center mt-2 disabled:opacity-60">
                  {busy ? 'Please wait…' : (mode === 'login' ? 'Sign In' : 'Create Account')}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            </motion.div>
          </AnimatePresence>
          </>)}
        </div>

        <p className="text-center text-white/50 text-xs mt-6">
          <Link to="/" className="hover:text-white transition-colors">← Back to home</Link>
        </p>
      </motion.div>
    </div>
  )
}

/* The code we emailed, typed here so the student never leaves the page they came for. */
function CodeStep({ email, place, confirm, onDone, onBack }) {
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [wait, setWait] = useState(60)
  useEffect(() => {
    if (!wait) return
    const id = setTimeout(() => setWait(wait - 1), 1000)
    return () => clearTimeout(id)
  }, [wait])

  const submit = async (e) => {
    e.preventDefault()
    if (code.length < 6) { setError('Type the whole code from the email.'); return }
    setBusy(true); setError(''); setNote('')
    const res = await confirm(email, code)
    setBusy(false)
    if (res.ok) onDone(res.user)
    else setError(res.error)
  }
  const again = async () => {
    setError(''); setNote(''); setWait(60)
    const res = await resendCode(email)
    if (res.ok) setNote('A new code is on its way.')
    else setError(res.error)
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 mb-1" style={{ fontFamily: 'Playfair Display, serif' }}>Check your Gmail</h1>
        <p className="text-sm text-gray-600 leading-relaxed">
          We sent a code to <strong className="text-gray-900 break-all">{email}</strong>. Type it here and {place ? <strong>{place}</strong> : 'your account'} opens.
        </p>
      </div>
      <Field icon={Mail} label="Code">
        <input id="email-code" value={code} onChange={e => { setCode(e.target.value.replace(/\D/g, '').slice(0, 10)); setError('') }}
          inputMode="numeric" autoComplete="one-time-code" autoFocus placeholder="12345678"
          className={inputClass + ' !text-2xl tracking-[0.35em] text-center font-semibold'} />
      </Field>
      {error && (
        <div role="alert" className="flex items-start gap-2 p-3 rounded-xl text-sm" style={{ background: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca' }}>
          <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" /> {error}
        </div>
      )}
      {note && <p role="status" className="text-sm text-emerald-700">{note}</p>}
      <button type="submit" disabled={busy} className="btn-primary justify-center disabled:opacity-60">
        {busy ? 'Checking…' : 'Confirm and open'} <ArrowRight className="w-4 h-4" />
      </button>
      <p className="text-sm text-gray-600">Can't find it? Look in Spam and Promotions.</p>
      <div className="flex flex-wrap justify-between gap-x-4">
        <button type="button" onClick={again} disabled={wait > 0} className="py-2 text-sm font-semibold text-primary disabled:text-gray-500">
          {wait > 0 ? `Send a new code in ${wait}s` : 'Send a new code'}
        </button>
        <button type="button" onClick={onBack} className="py-2 text-sm font-semibold text-primary">Wrong email? Change it</button>
      </div>
    </form>
  )
}

/* Forgotten password: ask for the email, then take the code and a new password together. */
function ResetStep({ start, reset, onDone, onBack }) {
  const [email, setEmail] = useState(start || '')
  const [sentTo, setSentTo] = useState(null)
  const [code, setCode] = useState('')
  const [codeUsed, setCodeUsed] = useState(false)
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [wait, setWait] = useState(0)
  useEffect(() => {
    if (!wait) return
    const id = setTimeout(() => setWait(wait - 1), 1000)
    return () => clearTimeout(id)
  }, [wait])

  const send = async (to, again) => {
    setBusy(true); setError(''); setNote('')
    const res = await sendResetCode(to)
    setBusy(false)
    if (!res.ok) { setError(res.error); return }
    setSentTo(res.email); setWait(60)
    if (again) setNote('A new code is on its way.')
  }
  const submit = async (e) => {
    e.preventDefault()
    if (!sentTo) { send(email); return }
    if (!codeUsed && code.length < 6) { setError('Type the whole code from the email.'); return }
    if (password.length < 8) { setError('Password must be at least 8 characters.'); return }
    setBusy(true); setError(''); setNote('')
    const res = await reset(sentTo, code, password, codeUsed)
    setBusy(false)
    if (res.ok) { onDone(res.user); return }
    if (res.codeUsed) setCodeUsed(true)
    setError(res.error)
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 mb-1" style={{ fontFamily: 'Playfair Display, serif' }}>{sentTo ? 'Choose a new password' : 'Forgot your password?'}</h1>
        <p className="text-sm text-gray-600 leading-relaxed">
          {sentTo ? <>If <strong className="text-gray-900 break-all">{sentTo}</strong> has an account, a code is in its inbox now.</> : 'Type the Gmail address of your account and we will send you a code.'}
        </p>
      </div>
      {!sentTo && (
        <Field icon={Mail} label="Email address">
          <input id="reset-email" type="email" autoComplete="email" autoFocus value={email} onChange={e => { setEmail(e.target.value); setError('') }} placeholder="you@gmail.com" className={inputClass} />
        </Field>
      )}
      {sentTo && !codeUsed && (
        <Field icon={Mail} label="Code">
          <input id="reset-code" value={code} onChange={e => { setCode(e.target.value.replace(/\D/g, '').slice(0, 10)); setError('') }}
            inputMode="numeric" autoComplete="one-time-code" autoFocus placeholder="12345678"
            className={inputClass + ' !text-2xl tracking-[0.35em] text-center font-semibold'} />
        </Field>
      )}
      {sentTo && (
        <Field icon={Lock} label="New password">
          <div className="relative">
            <input id="reset-password" type={show ? 'text' : 'password'} autoComplete="new-password" value={password} onChange={e => { setPassword(e.target.value); setError('') }}
              placeholder="At least 8 characters" className={inputClass + ' pr-12'} />
            <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute right-1 top-1/2 -translate-y-1/2 w-11 h-11 flex items-center justify-center text-gray-500">
              {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </Field>
      )}
      {error && (
        <div role="alert" className="flex items-start gap-2 p-3 rounded-xl text-sm" style={{ background: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca' }}>
          <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" /> {error}
        </div>
      )}
      {note && <p role="status" className="text-sm text-emerald-700">{note}</p>}
      <button type="submit" disabled={busy} className="btn-primary justify-center disabled:opacity-60">
        {busy ? 'One moment…' : sentTo ? 'Save and sign in' : 'Send me a code'} <ArrowRight className="w-4 h-4" />
      </button>
      {sentTo && <p className="text-sm text-gray-600">Can't find it? Look in Spam and Promotions.</p>}
      <div className="flex flex-wrap justify-between gap-x-4">
        {sentTo && !codeUsed && (
          <button type="button" onClick={() => send(sentTo, true)} disabled={wait > 0 || busy} className="py-2 text-sm font-semibold text-primary disabled:text-gray-500">
            {wait > 0 ? `Send a new code in ${wait}s` : 'Send a new code'}
          </button>
        )}
        <button type="button" onClick={onBack} className="py-2 text-sm font-semibold text-primary">Back to sign in</button>
      </div>
    </form>
  )
}

/* ── helpers ─────────────────────────────────── */
const inputClass =
  'w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-all bg-white placeholder-gray-400'

function Field({ icon: Icon, label, sublabel, children }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="flex items-center justify-between text-sm font-semibold text-gray-700">
        <span className="flex items-center gap-2">
          {Icon && <Icon className="w-4 h-4 text-primary" />}
          {label}
        </span>
        {sublabel && <span className="text-xs text-primary/80 font-normal">{sublabel}</span>}
      </label>
      {children}
    </div>
  )
}

function RadioField({
  icon: Icon,
  label,
  name,
  selected,
  onChange,
  options,
  otherValue,
  onOtherChange,
  otherPlaceholder = 'Please specify...',
}) {
  return (
    <div className="flex flex-col gap-2">
      <label className="flex items-center gap-2 text-sm font-semibold text-gray-700">
        {Icon && <Icon className="w-4 h-4 text-primary" />}
        {label}
      </label>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {options.map(opt => {
          const isChecked = selected === opt.value
          return (
            <label
              key={opt.value}
              className={`flex items-center gap-2.5 p-3 rounded-xl border cursor-pointer transition-all text-xs font-medium ${
                isChecked
                  ? 'border-primary bg-primary/5 text-primary font-semibold shadow-sm'
                  : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300'
              }`}
            >
              <input
                type="radio"
                name={name}
                value={opt.value}
                checked={isChecked}
                onChange={() => onChange(opt.value)}
                className="w-4 h-4 text-primary focus:ring-primary/20 accent-primary"
              />
              <span>{opt.label}</span>
            </label>
          )
        })}
      </div>

      <AnimatePresence>
        {selected === 'other' && onOtherChange && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="pt-1">
              <input
                type="text"
                value={otherValue || ''}
                onChange={e => onOtherChange(e.target.value)}
                placeholder={otherPlaceholder}
                className={inputClass}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}


function SelectField({
  icon: Icon,
  label,
  sublabel,
  value,
  onChange,
  placeholder,
  disabled = false,
  children,
  otherTrigger = 'other',
  otherValue,
  onOtherChange,
  otherPlaceholder = 'Please specify...',
}) {
  return (
    <div className="flex flex-col gap-2">
      <Field icon={Icon} label={label} sublabel={sublabel}>
        <div className="relative">
          <select
            value={value}
            onChange={e => onChange(e.target.value)}
            disabled={disabled}
            className={inputClass + ' appearance-none pr-10 [&_option]:text-gray-900 [&_optgroup]:text-gray-900 disabled:bg-gray-50 disabled:text-gray-400 ' + (value ? 'text-gray-900' : 'text-gray-400')}
          >
            <option value="" disabled>{placeholder}</option>
            {children}
          </select>
          <ChevronDown className="w-4 h-4 text-gray-400 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
      </Field>

      <AnimatePresence>
        {value === otherTrigger && onOtherChange && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <input
              type="text"
              value={otherValue || ''}
              onChange={e => onOtherChange(e.target.value)}
              placeholder={otherPlaceholder}
              maxLength={100}
              className={inputClass}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
