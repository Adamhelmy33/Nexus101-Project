import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react'
import {
  login as doLogin, logout as doLogout, register as doRegister, confirmEmail as doConfirm, resetPassword as doReset,
  pingActiveViewer,
} from '../lib/auth'
import { supabase } from '../lib/supabase'

const AuthContext = createContext(null)

/* Build the in-app user object directly from a Supabase session.
   Each query is independently try/catch'd so a failure on one
   never wipes the whole user. A degraded-but-valid user is always
   preferable to logging the person out. */
async function buildUserFromAuth(authUser) {
  let profile = null
  let purchases = []

  try {
    const { data } = await supabase
      .from('profiles')
      .select('email, name, role, major_subject, major_study_level')
      .eq('id', authUser.id)
      .maybeSingle()
    profile = data
  } catch (err) {
    console.warn('[AuthContext] profile fetch failed:', err)
  }

  try {
    const { data } = await supabase
      .from('purchases')
      .select('course_id, item_id, purchased_at, amount, method, txn_id')
      .eq('user_id', authUser.id)
      .order('purchased_at', { ascending: false })
    purchases = data || []
  } catch (err) {
    console.warn('[AuthContext] purchases fetch failed:', err)
  }

  return {
    id:           authUser.id,
    email:        profile?.email || authUser.email,
    name:         profile?.name || authUser.user_metadata?.name || '',
    isAdmin:      profile?.role === 'admin',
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

export function AuthProvider({ children }) {
  const [user, setUser]   = useState(null)
  const [ready, setReady] = useState(false)

  /* Tracks the user.id we last built a profile for, so onAuthStateChange
     can skip redundant refetches on TOKEN_REFRESHED / repeat INITIAL_SESSION. */
  const hydratedIdRef = useRef(null)

  /* ── Mount: bootstrap auth ──
     Canonical Supabase pattern:
       1. Subscribe to onAuthStateChange first (so no event is missed).
       2. Call getSession() to recover the persisted session from localStorage.
     Both paths funnel through one applySession() so the user state is
     always derived from a single source of truth.

     CRITICAL: setReady(true) MUST run in finally so a network failure
     during profile fetch never leaves the UI stuck on a spinner. */
  useEffect(() => {
    let alive = true

    async function applySession(session) {
      if (!alive) return
      try {
        if (!session?.user) {
          setUser(null)
          hydratedIdRef.current = null
          return
        }
        // Skip refetch if we already loaded this exact user.
        if (hydratedIdRef.current === session.user.id) return

        const u = await buildUserFromAuth(session.user)
        if (!alive) return
        try { localStorage.setItem('nexus-has-account', '1') } catch { /* storage blocked */ }
        setUser(u)
        hydratedIdRef.current = session.user.id
      } catch (err) {
        console.warn('[AuthContext] applySession failed:', err)
      } finally {
        if (alive) setReady(true)
      }
    }

    // Subscribe FIRST so no event is missed during the getSession await.
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      applySession(session)
    })

    // Recover persisted session — wrapped so a network/storage failure
    // can never leave `ready` false.
    ;(async () => {
      try {
        const { data: { session }, error } = await supabase.auth.getSession()
        if (error) console.warn('[AuthContext] getSession error:', error.message)
        await applySession(session)
      } catch (err) {
        console.warn('[AuthContext] getSession threw:', err)
        if (alive) setReady(true)
      }
    })()

    return () => {
      alive = false
      sub.subscription.unsubscribe()
    }
  }, [])

  /* ── Heartbeat: mark this student as on the site about once a minute
     while the page is visible (see pingActiveViewer) ── */
  useEffect(() => {
    if (!user) return
    const ping = () => pingActiveViewer(user.email)
    ping()
    const id = setInterval(ping, 60_000)
    const onVisible = () => { if (document.visibilityState === 'visible') ping() }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [user])

  const login = useCallback(async (email, password) => {
    const res = await doLogin(email, password)
    if (res.ok) {
      setUser(res.user)
      hydratedIdRef.current = res.user.id
    }
    return res
  }, [])

  const register = useCallback(async (data) => {
    const res = await doRegister(data)
    // Not signed in yet while the emailed code is still to be typed.
    if (res.ok && res.user?.id && !res.needsConfirmation) {
      setUser(res.user)
      hydratedIdRef.current = res.user.id
    }
    return res
  }, [])

  const confirmEmail = useCallback(async (email, code) => {
    const res = await doConfirm(email, code)
    if (res.ok) {
      setUser(res.user)
      hydratedIdRef.current = res.user.id
    }
    return res
  }, [])

  const resetPassword = useCallback(async (...args) => {
    const res = await doReset(...args)
    if (res.ok) {
      setUser(res.user)
      hydratedIdRef.current = res.user.id
    }
    return res
  }, [])

  const logout = useCallback(async () => {
    await doLogout()
    setUser(null)
    hydratedIdRef.current = null
  }, [])


  const refreshUser = useCallback(async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session?.user) return
      const u = await buildUserFromAuth(session.user)
      setUser(u)
    } catch (err) {
      console.warn('[AuthContext] refreshUser failed:', err)
    }
  }, [])

  const value = {
    user, ready,
    isLoggedIn: !!user,
    isAdmin:    !!user?.isAdmin,
    login, register, confirmEmail, resetPassword, logout, refreshUser,
  }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
