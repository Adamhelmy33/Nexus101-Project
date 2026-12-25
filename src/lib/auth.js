/* ═══════════════════════════════════════════════
   Nexus 101 — Supabase Auth Helpers
   ═══════════════════════════════════════════════
   Authentication, profiles, purchases — all live in Supabase.
   No localStorage user database. The Owner Dashboard reads
   straight from `profiles` and `purchases`.
*/

import { supabase } from './supabase'
import { nexusTrack } from '../data/programmes'
import { checkGmail, normalisePhone } from './validate'


/* ── No-op kept for backwards compatibility with AuthContext mount ── */
export function initAuthDB() { /* nothing to seed; Supabase owns the data */ }

/* ── Session ─────────────────────────────────── */
export async function getCurrentUser() {
  try {
    const { data: { session }, error } = await supabase.auth.getSession()
    if (error) { console.warn('[auth] getSession failed:', error.message); return null }
    if (!session?.user) return null
    return await loadUserWithProfile(session.user)
  } catch (err) {
    console.warn('[auth] getCurrentUser failed:', err)
    return null
  }
}

/* Build a usable user object from the auth.users row even if profile/purchases
   queries fail. We never throw — the UI gets a degraded-but-valid user instead
   of being kicked back to the login screen on a transient network blip. */
async function loadUserWithProfile(authUser) {
  let profile = null
  let purchases = []

  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('email, name, role, whatsapp_number, major_subject, major_study_level')
      .eq('id', authUser.id)
      .maybeSingle()
    if (error) console.warn('[auth] profile fetch failed:', error.message)
    else profile = data
  } catch (err) {
    console.warn('[auth] profile fetch threw:', err)
  }

  try {
    const { data, error } = await supabase
      .from('purchases')
      .select('course_id, item_id, purchased_at, amount, method, txn_id')
      .eq('user_id', authUser.id)
      .order('purchased_at', { ascending: false })
    if (error) console.warn('[auth] purchases fetch failed:', error.message)
    else purchases = data || []
  } catch (err) {
    console.warn('[auth] purchases fetch threw:', err)
  }

  return {
    id:           authUser.id,
    email:        profile?.email || authUser.email,
    name:         profile?.name || authUser.user_metadata?.name || '',
    isAdmin:      profile?.role === 'admin',
    whatsappNumber: profile?.whatsapp_number || '',
    majorSubject: profile?.major_subject || null,
    majorLevel:   profile?.major_study_level || null,
    purchases:    purchases.map(p => ({
      courseId:    p.course_id,
      itemId:      p.item_id ?? null,
      purchasedAt: p.purchased_at,
      amount:      p.amount,
      method:      p.method,
      txnId:       p.txn_id,
    })),
    registeredAt: authUser.created_at,
  }
}

/* ── Login / Logout ──────────────────────────── */
export async function login(email, password) {
  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: (email || '').toLowerCase().trim().replace(/@googlemail\.com$/, '@gmail.com'),
      password,
    })
    if (error?.code === 'email_not_confirmed' || /not confirmed/i.test(error?.message || ''))
      return { ok: false, needsConfirmation: true }
    if (error) return { ok: false, error: error.message || 'Invalid email or password.' }
    if (!data?.user) return { ok: false, error: 'Login failed. Please try again.' }
    const user = await loadUserWithProfile(data.user)
    pingActiveViewer(user.email)
    return { ok: true, user }
  } catch (err) {
    console.warn('[auth] login threw:', err)
    return { ok: false, error: 'Network error. Please try again.' }
  }
}

export async function logout() {
  try {
    const { data: { session } } = await supabase.auth.getSession()
    if (session?.user?.email) await removeActiveViewer(session.user.email)
    // This device only: their phone and laptop stay signed in separately.
    await supabase.auth.signOut({ scope: 'local' })
  } catch (err) {
    console.warn('[auth] logout threw:', err)
  }
}

/* ── Register ────────────────────────────────── */
export async function register(formData) {
  const {
    email: rawEmail,
    password,
    name,
    whatsappNumber,
    isReturningStudent,
    referralSource,
    highSchoolSystem,
    programme,
    level,
    acceptedPolicies,
  } = formData || {}

  if (!rawEmail || !password || !name)
    return { ok: false, error: 'Please fill in all required fields.' }
  const emailCheck = checkGmail(rawEmail)
  if (!emailCheck.ok) return { ok: false, error: emailCheck.error }
  const email = emailCheck.email
  if (password.length < 8)
    return { ok: false, error: 'Password must be at least 8 characters.' }
  const phoneCheck = normalisePhone(whatsappNumber)
  if (!phoneCheck.ok) return { ok: false, error: phoneCheck.error }
  if (isReturningStudent === undefined || isReturningStudent === null || isReturningStudent === '')
    return { ok: false, error: 'Please indicate if you are a returning student.' }
  if (!referralSource)
    return { ok: false, error: 'Please select how you heard about us.' }
  if (!highSchoolSystem)
    return { ok: false, error: 'Please select your high school system.' }
  if (!programme)
    return { ok: false, error: 'Please choose your major.' }
  if (!level)
    return { ok: false, error: 'Please choose your year.' }
  if (!acceptedPolicies)
    return { ok: false, error: 'Please agree to the Terms and Conditions and the Privacy Policy.' }

  // major_subject / major_study_level hold the Nexus track (empty for majors Nexus doesn't teach yet);
  // programme / programme_level hold exactly what the student picked.
  const { subject: majorSubject, level: majorStudyLevel } = nexusTrack(programme, level)
  const isReturningBool = isReturningStudent === 'yes' || isReturningStudent === true

  let data, error
  try {
    ({ data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          name,
          whatsapp_number: phoneCheck.phone,
          is_returning_student: isReturningBool,
          referral_source: referralSource,
          high_school_system: highSchoolSystem,
          major_subject: majorSubject,
          major_study_level: majorStudyLevel,
          programme,
          programme_level: level,
          // Proof of consent: when the student ticked the box, and which policy text they saw.
          accepted_policies_at: new Date().toISOString(),
          policy_version: '2026-12-22',
        },
      },
    }))
  } catch (err) {
    console.warn('[auth] signUp threw:', err)
    return { ok: false, error: 'Network error. Please try again.' }
  }
  if (error) {
    // The database refuses a sign-up that breaks the Gmail or phone rule; Supabase reports that as a generic error.
    if (/database error saving new user/i.test(error.message || ''))
      return { ok: false, error: 'We could not create your account. Check that your email is a Gmail address and your WhatsApp number is correct, then try again.' }
    return { ok: false, error: error.message }
  }
  if (!data?.user) return { ok: false, error: 'Could not create account.' }
  // With email confirmation on, Supabase answers a repeat sign-up with a user that has no identities.
  if (!data.session && data.user.identities && data.user.identities.length === 0)
    return { ok: false, error: 'This email already has an account. Sign in instead.' }

  // The handle_new_user() trigger creates the profiles row server-side.
  // If email confirmation is enabled, session may be null until the user verifies.
  const user = data.session
    ? await loadUserWithProfile(data.user)
    : {
        id:        data.user.id,
        email,
        name,
        isAdmin:   false,
        purchases: [],
        registeredAt: data.user.created_at,
      }

  if (data.session) pingActiveViewer(email)
  return { ok: true, user, needsConfirmation: !data.session }
}



/* ── Email confirmation ──
   A new student types the code we emailed. The profile row (and so the students
   list) is made only then, see migration 0048. */
export async function confirmEmail(email, code) {
  try {
    const { data, error } = await supabase.auth.verifyOtp({ email, token: String(code).replace(/\D/g, ''), type: 'email' })
    if (error) return { ok: false, error: /expired|invalid/i.test(error.message || '') ? 'That code is wrong or has expired. Check it, or ask for a new one.' : (error.message || 'Could not check the code.') }
    if (!data?.user) return { ok: false, error: 'Could not check the code. Please try again.' }
    const user = await loadUserWithProfile(data.user)
    pingActiveViewer(user.email)
    return { ok: true, user }
  } catch (err) {
    console.warn('[auth] confirmEmail threw:', err)
    return { ok: false, error: 'Network error. Please try again.' }
  }
}
export async function resendCode(email) {
  try {
    const { error } = await supabase.auth.resend({ type: 'signup', email })
    if (!error) return { ok: true }
    return { ok: false, error: /rate limit|security purposes|seconds/i.test(error.message || '') ? 'We sent one a moment ago. Wait a minute, then ask again.' : (error.message || 'Could not send the code.') }
  } catch { return { ok: false, error: 'Network error. Please try again.' } }
}

/* ── Forgotten password ──
   A code goes to the email; the code and the new password are sent together.
   Supabase does not say whether the email has an account, and neither do we. */
export async function sendResetCode(rawEmail) {
  const check = checkGmail(rawEmail)
  if (!check.ok) return { ok: false, error: check.error }
  try {
    const { error } = await supabase.auth.resetPasswordForEmail(check.email)
    if (!error) return { ok: true, email: check.email }
    return { ok: false, error: /rate limit|security purposes|seconds/i.test(error.message || '') ? 'We sent one a moment ago. Wait a minute, then ask again.' : (error.message || 'Could not send the code.') }
  } catch { return { ok: false, error: 'Network error. Please try again.' } }
}
/* A code works once, so after it is accepted only the password is tried again (codeUsed). */
export async function resetPassword(email, code, password, codeUsed = false) {
  try {
    let user
    if (!codeUsed) {
      const { data, error } = await supabase.auth.verifyOtp({ email, token: String(code).replace(/\D/g, ''), type: 'recovery' })
      if (error || !data?.user) return { ok: false, error: 'That code is wrong or has expired. Check it, or ask for a new one.' }
      user = data.user
    }
    const { data, error } = await supabase.auth.updateUser({ password })
    // Their old password typed again: it works, so let them in.
    if (error && error.code !== 'same_password') return { ok: false, codeUsed: true, error: error.message || 'Could not save the password. Please try again.' }
    const full = await loadUserWithProfile(data?.user || user || (await supabase.auth.getUser()).data.user)
    pingActiveViewer(full.email)
    return { ok: true, user: full }
  } catch (err) {
    console.warn('[auth] resetPassword threw:', err)
    return { ok: false, error: 'Network error. Please try again.' }
  }
}

/* ── Active viewers ──
   Each signed-in page records "last seen" in the database about once a minute
   while it is visible (touch_last_seen, migration 0032). The admin page counts
   profiles seen in the last ACTIVE_WINDOW_MS. The email argument is kept so the
   callers stay the same; the database uses the signed-in user. */
export const ACTIVE_WINDOW_MS = 3 * 60 * 1000

export function pingActiveViewer(email) {
  if (!email) return
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
  supabase.rpc('touch_last_seen', { online: true }).then(({ error }) => {
    if (error) console.warn('[auth] touch_last_seen failed:', error.message)
  }, () => {})
}
export async function removeActiveViewer(email) {
  if (!email) return
  try {
    await supabase.rpc('touch_last_seen', { online: false })
  } catch { /* signing out anyway */ }
}
export function getActiveViewers(users) {
  const now = Date.now()
  return (users || [])
    .filter(u => u.lastSeenAt && now - new Date(u.lastSeenAt).getTime() < ACTIVE_WINDOW_MS)
    .map(u => u.email)
}

/* ── Admin: list every user (live from Supabase) ── */
export async function getAllUsers() {
  let profiles = []
  let allPurchases = []

  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, email, name, role, created_at, last_seen_at, major_subject, major_study_level, programme, programme_level, whatsapp_number, is_returning_student, referral_source, high_school_system')
      .order('created_at', { ascending: false })
    if (error) { console.warn('[auth] getAllUsers profiles failed:', error.message); return [] }
    profiles = data || []
  } catch (err) {
    console.warn('[auth] getAllUsers profiles threw:', err)
    return []
  }

  try {
    const { data, error } = await supabase
      .from('purchases')
      .select('user_id, course_id, item_id, purchased_at, amount, method, txn_id')
    if (error) console.warn('[auth] getAllUsers purchases failed:', error.message)
    else allPurchases = data || []
  } catch (err) {
    console.warn('[auth] getAllUsers purchases threw:', err)
  }

  const byUser = new Map()
  for (const p of (allPurchases || [])) {
    if (!byUser.has(p.user_id)) byUser.set(p.user_id, [])
    byUser.get(p.user_id).push({
      courseId:    p.course_id,
      itemId:      p.item_id ?? null,
      purchasedAt: p.purchased_at,
      amount:      p.amount,
      method:      p.method,
      txnId:       p.txn_id,
    })
  }

  return profiles.map(p => ({
    id:                 p.id,
    email:              p.email,
    name:               p.name,
    isAdmin:            p.role === 'admin',
    registeredAt:       p.created_at,
    lastSeenAt:         p.last_seen_at ?? null,
    majorSubject:       p.major_subject ?? null,
    majorStudyLevel:    p.major_study_level ?? null,
    programme:          p.programme ?? null,
    programmeLevel:     p.programme_level ?? null,
    whatsappNumber:     p.whatsapp_number ?? null,
    isReturningStudent: p.is_returning_student ?? null,
    referralSource:     p.referral_source ?? null,
    highSchoolSystem:   p.high_school_system ?? null,
    purchases:          byUser.get(p.id) || [],
  }))
}


