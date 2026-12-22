/* A friend's code from a shared link (?ref=CODE) waits here until booking. */
const KEY = 'nexus-ref-code'
const clean = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20)

export function savedCode() {
  try { return clean(localStorage.getItem(KEY)) } catch { return '' }
}
export function saveCode(code) {
  try { if (clean(code)) localStorage.setItem(KEY, clean(code)); else localStorage.removeItem(KEY) } catch { /* private mode */ }
}
export function catchCodeFromLink() {
  const c = new URLSearchParams(window.location.search).get('ref')
  if (c) saveCode(c)
}
export const inviteLink = (code) => `${window.location.origin}/store?ref=${code}`
