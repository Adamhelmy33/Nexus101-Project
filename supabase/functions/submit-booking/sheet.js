/* How a website booking is written in the "Season Master" sheet.

   Make.com and "Money main Calc" both read that sheet, so every answer must be
   spelled exactly as they expect. Each tab lists its columns in order, and each
   module lists the sheet's name for every test title used on the website.
   A test whose title is not listed here can't be booked: add it here first,
   in Make ("Resolve folder ID") and in the calculator.

   Used by the submit-booking function and by the website. */

const NONE = 'Not Booking'
const WHOLE = 'Whole Module'

const m = (slug, name, items, whole = null) => ({ slug, name, items, whole })
const TESTS = { 'Test 1': 'Test 1', 'Test 2': 'Test 2', Final: 'Final' }
const EXAMS = { 'Exam 1': 'Exam 1', 'Exam 2': 'Exam 2' }
const SUB = { Subscription: 'Subscription' }

export const TABS = {
  'engineering/ifp': {
    tab: 'IFP Engineering',
    before: ['time', 'email', 'name', 'email', 'phone'],
    modules: [
      m('uh-eng-math1-ifp', 'Engineering Mathematics 1', TESTS, WHOLE),
      m('uh-eng-sci1-ifp', 'Engineering Science 1', TESTS, WHOLE),
      m('uh-eng-aes-ifp', 'Applied Engineering Sciences (CS)', { 'Test 1': 'Test 1', 'Test 2': 'Test 2' }, WHOLE),
      m('uh-eng-math2-ifp', 'Engineering Mathematics 2', TESTS, WHOLE),
      m('uh-eng-sci2-ifp', 'Engineering Science 2', TESTS, WHOLE),
    ],
    after: ['method', 'from', 'receipt'],
  },
  'pharmacy/ifp': {
    tab: 'IFP Pharmacy',
    before: ['time', 'email', 'name', 'email', 'phone'],
    modules: [
      m('uh-pharma-chem1-ifp', 'Chemistry 1', EXAMS, WHOLE),
      m('uh-pharma-bio1-ifp', 'Biology 1', EXAMS, WHOLE),
      m('uh-pharma-chemadv-ifp', 'Advanced Chemistry', EXAMS, WHOLE),
      m('uh-pharma-bio2-ifp', 'Biology 2', EXAMS, WHOLE),
    ],
    after: ['method', 'from', 'receipt'],
  },
  'physiotherapy/ifp': {
    tab: 'IFP Physiotherapy',
    before: ['time', 'name', 'email', 'phone'],
    modules: [
      m('uh-physio-biochem-ifp', 'Biochemistry', { 'Exam 1': 'In class test 1', 'Exam 2': 'In class test 2' }, WHOLE),
    ],
    after: ['method', 'from', 'receipt'],
  },
  'engineering/level-4': {
    tab: 'Level 4 Engineering',
    before: ['time', 'name', 'email', 'phone'],
    modules: [
      m('uh-eng-math-l4', 'Engineering Mathematics', { ICT: 'In-Class Test (MEM)', 'Final Exam': 'Final Exam' }),
      m('uh-eng-mech-science-l4', 'Mechanical Science', { 'Phase Test': 'Phase Test', Final: 'Final' }),
      m('uh-eng-digital-electronics-l4', 'Digital Electronics', { Subscription: 'Final', Final: 'Final' }),
      m('uh-eng-design-catia-l4', 'Introduction to Design (Catia)', { Subscription: 'Full Course', 'Written Exam': 'Written Exam' }),
      m('uh-eng-programming-l4', 'Computer Programming for Electronic Engineers', { Subscription: 'Final', Final: 'Final' }),
      m('uh-eng-manufacturing-l4', 'Introduction to Manufacturing Technology', { 'In-Class Test': 'In-Class Test', Final: 'Final' }),
    ],
    after: ['method', 'from', 'receipt'],
    // These two modules were added to the sheet after the payment columns.
    late: [
      m('uh-electronic-systems-l4', 'Introduction to Electronic systems', { 'ICT 1': 'In-Class Test 1', 'ICT 2': 'In-Class Test 2' }),
      m('uh-circuit-theory-l4', 'Circuit Theory and Analysis', { 'ICT 1': 'In-Class Test 1' }),
    ],
  },
  'physiotherapy/level-4': {
    tab: 'Level 4 Physiotherapy',
    before: ['time', 'name', 'email', 'phone', 'bundle'],
    bundles: {
      'd1000000-0000-0000-0000-000000000001': 'Physio Bundle: Cardio + Neuro',
      'd1000000-0000-0000-0000-000000000002': 'Physio Bundle: Cardio + MSK',
      'd1000000-0000-0000-0000-000000000003': 'Physio Bundle: Neuro + MSK',
      'd1000000-0000-0000-0000-000000000004': 'Cardio + Neuro + MSK (Best Value)',
    },
    modules: [
      m('uh-physio-cardio1-l4', 'Cardiorespiratory 1', SUB),
      m('uh-physio-neuro1-l4', 'Neuroscience 1', SUB),
      m('uh-physio-msk1-l4', 'Musculoskeletal 1', SUB),
    ],
    after: ['method', 'from', 'receipt'],
  },
  'physiotherapy/level-5': {
    tab: 'Level 5 Physiotherapy',
    before: ['time', 'name', 'email', 'phone'],
    modules: [
      m('uh-physio-cardio2-l5', 'Cardiorespiratory 2', SUB),
    ],
    after: ['method', 'from', 'receipt'],
  },
}

export const PAYMENT_METHODS = ['Vodafone Cash', 'InstaPay']

const norm = (s) => String(s ?? '').trim().toLowerCase()

/* The sheet's module name and answer for one pick (itemTitle null = whole module),
   or null when the sheet has no such answer. */
export function sheetPick(levelKey, courseSlug, itemTitle) {
  const t = TABS[levelKey]
  const mod = t && [...t.modules, ...(t.late || [])].find((x) => x.slug === courseSlug)
  if (!mod) return null
  if (itemTitle == null) return mod.whole ? { module: mod.name, item: mod.whole } : null
  const hit = Object.entries(mod.items).find(([title]) => norm(title) === norm(itemTitle))
  return hit ? { module: mod.name, item: hit[1] } : null
}

/* The whole row, in the tab's column order. `answers` is { module name: answer }
   and `bundle` is the bundle's own name in the tabs that have a bundle column. */
export function sheetRow(levelKey, details, answers, bundle = null) {
  const t = TABS[levelKey]
  // The leading ' tells Google Sheets "this is text": phone numbers keep their
  // first 0, and nothing a student types can run as a formula.
  const TEXT = ['name', 'email', 'phone', 'from']
  const cell = (k) => (k === 'bundle' ? bundle || NONE : TEXT.includes(k) ? `'${details[k] ?? ''}` : details[k] ?? '')
  const pick = (x) => answers[x.name] || NONE
  return [...t.before.map(cell), ...t.modules.map(pick), ...t.after.map(cell), ...(t.late || []).map(pick)]
}
