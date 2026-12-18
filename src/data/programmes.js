// Every University of Hertfordshire (GAF) programme, taken from the GPA calculator's data
// (public/tools/nexus-gpa-calculator.html). Used by the sign-up form.

export const SCHOOLS = [
  { id: 'eng', name: 'Engineering and Computer Science' },
  { id: 'business', name: 'Business' },
  { id: 'creative', name: 'Creative Arts' },
  { id: 'humanities', name: 'Mass Communication' },
  { id: 'health', name: 'Physiotherapy' },
  { id: 'life', name: 'Life and Medical Sciences' },
]

export const PROGRAMMES = [
  { id: 'civil', school: 'eng', name: 'BEng (Hons) Civil Engineering', levels: ['l4', 'l5', 'l6'] },
  { id: 'eee', school: 'eng', name: 'BEng (Hons) Electrical and Electronic Engineering', levels: ['l4', 'l5', 'l6'] },
  { id: 'mem', school: 'eng', name: 'BEng (Hons) Mechanical Engineering (Mechatronics)', levels: ['l4', 'l5', 'l6'] },
  { id: 'cs-ai', school: 'eng', name: 'BSc (Hons) Computer Science (Artificial Intelligence)', levels: ['l4', 'l5', 'l6'] },
  { id: 'cs-cyber', school: 'eng', name: 'BSc (Hons) Computer Science (Cyber Security and Networks)', levels: ['l4', 'l5', 'l6'] },
  { id: 'accounting-finance', school: 'business', name: 'BA (Hons) Accounting and Finance', levels: ['l4', 'l5', 'l6'] },
  { id: 'advertising', school: 'business', name: 'BA (Hons) Advertising and Digital Marketing', levels: ['l4', 'l5', 'l6'] },
  { id: 'business-admin', school: 'business', name: 'BA (Hons) Business Administration', levels: ['l4', 'l5', 'l6'] },
  { id: 'bm-info-systems', school: 'business', name: 'BA (Hons) Business Management with Information Systems', levels: ['l4', 'l5', 'l6'] },
  { id: 'bm-leadership', school: 'business', name: 'BA (Hons) Business Management with Leadership and Management', levels: ['l4', 'l5', 'l6'] },
  { id: 'economics-finance', school: 'business', name: 'BSc (Hons) Economics and Finance', levels: ['l4', 'l5', 'l6'] },
  { id: 'business-analytics-ai', school: 'business', name: 'BA (Hons) Business Analytics and AI', levels: ['l4', 'l5', 'l6'] },
  { id: 'business-fintech', school: 'business', name: 'BA (Hons) Business and FinTech', levels: ['l4', 'l5', 'l6'] },
  { id: 'architecture', school: 'creative', name: 'BA (Hons) Architecture', levels: ['l4', 'l5', 'l6'] },
  { id: 'digital-media', school: 'creative', name: 'BA (Hons) Digital Media Design', levels: ['l4', 'l5', 'l6'] },
  { id: 'fashion', school: 'creative', name: 'BA (Hons) Fashion and Fashion Business', levels: ['l4', 'l5', 'l6'] },
  { id: 'interior', school: 'creative', name: 'BA (Hons) Interior Architecture and Design', levels: ['l4', 'l5', 'l6'] },
  { id: 'mass-comm', school: 'humanities', name: 'BA (Hons) Mass Communication', levels: ['l4', 'l5', 'l6'] },
  { id: 'physiotherapy', school: 'health', name: 'BSc (Hons) Physiotherapy', levels: ['l4', 'l5', 'l6'] },
  { id: 'mpharm', school: 'life', name: 'Master of Pharmacy (MPharm)', levels: ['l4', 'l5', 'l6', 'l7'] },
  { id: 'pharm-sci', school: 'life', name: 'BSc (Hons) Pharmaceutical Science', levels: ['l4', 'l5', 'l6'] },
  { id: 'nutrition', school: 'life', name: 'BSc (Hons) Nutrition and Dietetics', levels: ['l4', 'l5', 'l6'] },
  { id: 'psychology', school: 'life', name: 'BSc (Hons) Psychology', levels: ['l4', 'l5', 'l6'] },
]

// Years a student can pick. 'ifp' is the foundation year every programme starts with.
export const LEVEL_OPTIONS = [
  { id: 'ifp',     label: 'Foundation year (IFP)' },
  { id: 'level-4', label: 'Level 4' },
  { id: 'level-5', label: 'Level 5' },
  { id: 'level-6', label: 'Level 6' },
  { id: 'level-7', label: 'Level 7' },
]

export const OTHER_PROGRAMME = 'other'

export function programmeById(id) {
  return PROGRAMMES.find(p => p.id === id) || null
}

// Years that exist for a programme (all of them when the student typed their own).
export function levelsFor(programmeId) {
  const p = programmeById(programmeId)
  if (!p) return LEVEL_OPTIONS
  const keys = ['ifp', ...p.levels.map(l => 'level-' + l.slice(1))]
  return LEVEL_OPTIONS.filter(o => keys.includes(o.id))
}

// The Nexus 101 track a student belongs to, saved as major_subject / major_study_level.
// Engineering, Physiotherapy and Pharmacy are the areas Nexus teaches. Pharmaceutical Science
// and Nutrition share the Pharmacy foundation year, so they count as Pharmacy at IFP only.
export function nexusTrack(programmeId, level) {
  const p = programmeById(programmeId)
  if (!p || !level) return { subject: null, level: null }
  let subject = null
  if (p.school === 'eng') subject = 'engineering'
  else if (p.id === 'physiotherapy') subject = 'physiotherapy'
  else if (p.id === 'mpharm' || (level === 'ifp' && ['pharm-sci', 'nutrition'].includes(p.id))) subject = 'pharmacy'
  return subject ? { subject, level } : { subject: null, level: null }
}

// The store page that matches what a student studies, or null when Nexus has none yet.
const STORE_PAGES = {
  'engineering/ifp':       () => true,
  'engineering/level-4':   id => id === 'eee' || id === 'mem',
  'physiotherapy/ifp':     () => true,
  'physiotherapy/level-4': () => true,
  'physiotherapy/level-5': () => true,
  'pharmacy/ifp':          () => true,
}
export function storePathFor(programmeId, level) {
  const t = nexusTrack(programmeId, level)
  const key = t.subject && `${t.subject}/${t.level}`
  return key && STORE_PAGES[key] && STORE_PAGES[key](programmeId) ? `/store/uh/${key}` : null
}

// How the admin portal shows a student's programme and year.
export function describeProgramme(programme, level) {
  if (!programme) return null
  const p = programmeById(programme)
  const name = p ? p.name : programme.replace(/^Other:\s*/, '')
  const lv = LEVEL_OPTIONS.find(o => o.id === level)
  return lv ? `${name}, ${lv.label}` : name
}

// The GPA calculator's hash for a programme and year, for example "eee/l4" or "mpharm/ifp".
export function calculatorHash(programme, level) {
  if (!programmeById(programme) || !level) return ''
  return `${programme}/${level === 'ifp' ? 'ifp' : 'l' + level.slice(-1)}`
}
