import { supabase } from './supabase'

/* Calls the submit-booking function. If the server says the sign-in has ended,
   renew it once. If it can't be renewed, sign out on this device, so the
   page sends the student to sign in instead of only showing an error. */
export async function callBooking(body) {
  const send = () => supabase.functions.invoke('submit-booking', { body })
  const first = await send()
  if (first.error?.context?.status !== 401) return first
  const { error } = await supabase.auth.refreshSession()
  if (error?.name === 'AuthRetryableFetchError') return first   // no internet: keep them signed in
  const again = error ? first : await send()
  if (again.error?.context?.status === 401) await supabase.auth.signOut({ scope: 'local' })
  return again
}
