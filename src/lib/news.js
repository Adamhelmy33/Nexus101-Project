import { supabase } from './supabase'
import { UH_SUBJECTS } from '../data/constants'

/* Home page news. Written in the admin portal (News), stored in site_news. */

const SOURCE_KEY = 'nexus-news-source'

export const isInternal = (href) => typeof href === 'string' && /^\/(?![/\\])/.test(href)
export const isSafeHref = (href) => isInternal(href) || /^https:\/\/\S+$/.test(href || '')

export const youtubeId = (url) =>
  /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:\S*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})/.exec(url || '')?.[1] || null

/* The picture for an item: a YouTube link gives the video's own picture. */
export function pictureOf(item) {
  const id = youtubeId(item.image_url) || (!item.image_url && youtubeId(item.href))
  if (id) return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`
  return /^https:\/\//.test(item.image_url || '') ? item.image_url : null
}

/* "Physiotherapy · Level 5", or null for news that is for everyone. */
export function audienceOf(item) {
  const s = UH_SUBJECTS.find(x => x.id === item.subject)
  if (!s) return null
  const t = s.tracks.find(x => x.id === item.study_level)
  return t ? `${s.label} · ${t.label}` : s.label
}

/* Today in Cairo as YYYY-MM-DD, the same day the database uses. */
export const cairoToday = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())

export const isLive = (n, today = cairoToday()) =>
  n.published !== false && n.starts_on <= today && (!n.ends_on || n.ends_on >= today)

/* A signed-in student's own major and year come first; order is kept otherwise. */
export function forStudent(items, user) {
  if (!user?.majorSubject) return items
  const score = (n) => {
    if (n.subject === user.majorSubject) return !n.study_level || n.study_level === user.majorLevel ? 0 : 2
    return n.subject ? 3 : 1
  }
  return items.map((n, i) => [score(n), i, n]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2])
}

/* Live news. With nothing live (or the table unreadable), the newest free
   revision stands in, so the home page never leads with an empty space. */
export async function loadNews() {
  try {
    const { data, error } = await supabase.from('site_news')
      .select('id, title, body, button_label, href, image_url, subject, study_level, starts_on, ends_on, published, position, created_at')
      .order('position').order('created_at', { ascending: false })
    const live = error ? [] : (data || []).filter(n => isLive(n) && isSafeHref(n.href))
    if (live.length) return live
  } catch { /* fall through to the newest free revision */ }
  try {
    const { data } = await supabase.from('level_free_revisions')
      .select('id, title, subject, study_level, href').eq('published', true)
      .order('created_at', { ascending: false }).limit(1)
    const r = data?.[0]
    if (!r) return []
    return [{
      id: `free-${r.id}`, fallback: true,
      title: r.title.split('|')[0].trim(), body: 'A free revision, open now.', button_label: 'Watch free',
      href: `/store/uh/${r.subject}/${r.study_level}`, image_url: r.href, subject: r.subject, study_level: r.study_level,
    }]
  } catch { return [] }
}

/* Counts, for the admin portal. They never hold the visitor up. */
export function newsOpened(item) {
  if (!item || item.fallback) return
  try { sessionStorage.setItem(SOURCE_KEY, item.id) } catch { /* storage blocked */ }
  supabase.rpc('news_opened', { p_id: item.id }).then(() => {}, () => {})
}
export function newsSignup() {
  let id = null
  try { id = sessionStorage.getItem(SOURCE_KEY); sessionStorage.removeItem(SOURCE_KEY) } catch { /* storage blocked */ }
  if (id) supabase.rpc('news_signup', { p_id: id }).then(() => {}, () => {})
}
