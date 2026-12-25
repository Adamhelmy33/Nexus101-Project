import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import {
  Users, Activity, LogOut, MessageCircle, Store as StoreIcon, BookOpen, UserSquare2, Download, ShoppingCart, UserPlus, ChevronDown, Inbox, Megaphone,
} from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { getAllUsers, getActiveViewers } from '../lib/auth'
import Logo from '../components/Logo'
import { describeProgramme } from '../data/programmes'
import { buildXlsx, downloadBlob } from '../lib/xlsx'
import StoreLevelsPanel from './admin/StoreLevelsPanel'
import ModulesPanel from './admin/ModulesPanel'
import TeamPanel from './admin/TeamPanel'
import OrdersPanel from './admin/OrdersPanel'
import BookingsPanel from './admin/BookingsPanel'
import NewsPanel from './admin/NewsPanel'

const TABS = [
  { id: 'students', label: 'Students', icon: Users, blurb: 'Registered students and who is online.' },
  { id: 'new', label: 'New sign-ups', icon: UserPlus, blurb: 'Students who created an account in the last 7 days, newest first.' },
  { id: 'bookings', label: 'Bookings', icon: Inbox, blurb: 'Bookings sent from the website, with receipts and payment details.' },
  { id: 'orders', label: 'Orders', icon: ShoppingCart, blurb: 'Every cart checkout, with the student, picks and total.' },
  { id: 'news', label: 'News', icon: Megaphone, blurb: 'What the home page leads with, and how many accounts each item brought.' },
  { id: 'levels', label: 'Store levels', icon: StoreIcon, blurb: 'Show or hide levels, WhatsApp group links and free revision videos.' },
  { id: 'modules', label: 'Modules & prices', icon: BookOpen, blurb: 'Module titles, prices, order form links and bundles.' },
  { id: 'team', label: 'Team', icon: UserSquare2, blurb: 'Instructors on the Team page.' },
]

const MAJOR_GROUPS = [
  { id: 'eng-ifp', title: 'Engineering — IFP', subject: 'engineering', level: 'ifp' },
  { id: 'eng-l4', title: 'Engineering — Level 4', subject: 'engineering', level: 'level-4' },
  { id: 'phys-ifp', title: 'Physiotherapy — IFP', subject: 'physiotherapy', level: 'ifp' },
  { id: 'phys-l4', title: 'Physiotherapy — Level 4', subject: 'physiotherapy', level: 'level-4' },
  { id: 'phys-l5', title: 'Physiotherapy — Level 5', subject: 'physiotherapy', level: 'level-5' },
  { id: 'pharm-ifp', title: 'Pharmacy — IFP', subject: 'pharmacy', level: 'ifp' },
  { id: 'unspecified', title: 'Other majors and years', isUnspecified: true },
]

const HIGH_SCHOOL_LABELS = {
  igcse: 'IGCSE',
  american: 'American',
  thanweya_amma: 'Thanweya Amma',
  ib: 'IB',
  stem: 'STEM',
  other: 'Other',
}

const REFERRAL_LABELS = {
  friend_referral: 'Friend / Referral',
  whatsapp_group: 'WhatsApp Group',
  whatsapp_approach: 'WhatsApp approach',
  instagram: 'Instagram',
  email: 'Email',
  other: 'Other',
}

function formatHighSchool(slug) {
  if (!slug) return '—'
  return HIGH_SCHOOL_LABELS[slug] || slug
}

function formatReferral(slug) {
  if (!slug) return '—'
  return REFERRAL_LABELS[slug] || slug
}

const SUBJECT_LABELS = { engineering: 'Engineering', physiotherapy: 'Physiotherapy', pharmacy: 'Pharmacy' }
const LEVEL_LABELS = { ifp: 'IFP', 'level-4': 'Level 4', 'level-5': 'Level 5' }
const dateText = (v) => (v ? new Date(v).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '')

/* Every registered user as one Excel sheet, newest first. */
function downloadStudents(users, name = 'students') {
  const rows = [[
    'Name', 'Email', 'WhatsApp', 'Subject', 'Year', 'Programme', 'Returning student',
    'High school', 'How they heard about us', 'Registered', 'Last on the site', 'Purchases', 'Account',
  ]]
  users.forEach(u => rows.push([
    u.name || '',
    u.email || '',
    u.whatsappNumber || '',
    SUBJECT_LABELS[u.majorSubject] || u.majorSubject || '',
    LEVEL_LABELS[u.majorStudyLevel] || u.majorStudyLevel || '',
    describeProgramme(u.programme, u.programmeLevel) || '',
    u.isReturningStudent === true ? 'Yes' : u.isReturningStudent === false ? 'No' : '',
    u.highSchoolSystem ? formatHighSchool(u.highSchoolSystem) : '',
    u.referralSource ? formatReferral(u.referralSource) : '',
    dateText(u.registeredAt),
    dateText(u.lastSeenAt),
    (u.purchases || []).length,
    u.isAdmin ? 'Admin' : 'Student',
  ]))
  const today = new Date().toISOString().slice(0, 10)
  downloadBlob(buildXlsx(rows, 'Students'), `nexus101-${name}-${today}.xlsx`)
}

const WEEK_MS = 7 * 864e5
const isNew = (u) => !!u.registeredAt && Date.now() - new Date(u.registeredAt).getTime() < WEEK_MS

/* Which department list a student falls under. */
function groupIdOf(u) {
  const g = MAJOR_GROUPS.find(g => !g.isUnspecified && g.subject === u.majorSubject && g.level === u.majorStudyLevel)
  return g ? g.id : 'unspecified'
}
const departmentOf = (u) => MAJOR_GROUPS.find(g => g.id === groupIdOf(u))?.title || 'Other majors and years'

/* New sign-ups: the last 7 days, newest first, with a button per department. */
function NewSignups({ users, activeViewers, loading }) {
  const [dept, setDept] = useState('all')
  const fresh = users.filter(isNew).sort((a, b) => new Date(b.registeredAt) - new Date(a.registeredAt))
  const counts = MAJOR_GROUPS.map(g => ({ ...g, n: fresh.filter(u => groupIdOf(u) === g.id).length }))
  const shown = dept === 'all' ? fresh : fresh.filter(u => groupIdOf(u) === dept)
  const chip = (active) => `px-3.5 py-2 rounded-xl text-sm font-semibold border transition-colors ${active
    ? 'bg-primary text-white border-primary' : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'}`
  return (
    <div className="mt-8 space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={chip(dept === 'all')} onClick={() => setDept('all')}>All departments · {fresh.length}</button>
        {counts.filter(g => g.n > 0).map(g => (
          <button key={g.id} type="button" className={chip(dept === g.id)} onClick={() => setDept(g.id)}>{g.title} · {g.n}</button>
        ))}
        <button type="button" onClick={() => downloadStudents(shown, 'new-signups')} disabled={!shown.length}
          className="ml-auto inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
          style={{ background: '#107c41' }}>
          <Download className="w-4 h-4" /> Download Excel
        </button>
      </div>
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        {loading ? (
          <p className="p-6 text-sm text-gray-400">Loading students…</p>
        ) : shown.length === 0 ? (
          <p className="p-6 text-center text-sm text-gray-500">No new accounts in the last 7 days{dept === 'all' ? '' : ' in this department'}.</p>
        ) : (
          <UserTable users={shown} activeViewers={activeViewers} showDepartment />
        )}
      </div>
    </div>
  )
}

export default function Admin() {
  const { user, logout } = useAuth()
  const [allUsers, setAllUsers]    = useState([])
  const [activeViewers, setActive] = useState([])
  const [loading, setLoading]      = useState(true)
  const [tab, setTab] = useState(() => {
    const t = window.location.hash.replace('#', '')
    return TABS.some(x => x.id === t) ? t : 'students'
  })
  function openTab(id) {
    setTab(id)
    window.history.replaceState(null, '', `#${id}`)
  }
  const activeTab = TABS.find(t => t.id === tab)

  // Department lists start folded so every department is one click away.
  const [openGroups, setOpenGroups] = useState(() => new Set())
  const toggleGroup = (id) => setOpenGroups(prev => {
    const next = new Set(prev)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    return next
  })

  /* ── Group users by major_subject + major_study_level ── */
  const groupedUsers = MAJOR_GROUPS.map(group => {
    let users
    if (group.isUnspecified) {
      users = allUsers.filter(u =>
        !u.majorSubject ||
        !u.majorStudyLevel ||
        !MAJOR_GROUPS.some(g => !g.isUnspecified && g.subject === u.majorSubject && g.level === u.majorStudyLevel)
      )
    } else {
      users = allUsers.filter(u => u.majorSubject === group.subject && u.majorStudyLevel === group.level)
    }
    return { ...group, users }
  })

  /* ── Fetch live data from Supabase, refresh every 10s ── */
  useEffect(() => {
    let alive = true
    async function fetchAll() {
      const users = await getAllUsers()
      if (!alive) return
      setAllUsers(users)
      setActive(getActiveViewers(users))
      setLoading(false)
    }
    fetchAll()
    const id = setInterval(fetchAll, 10_000)
    return () => { alive = false; clearInterval(id) }
  }, [])

  return (
    <div className="min-h-screen" style={{ background: '#f8faff' }}>

      {/* ── Header ── */}
      <header className="bg-white shadow-sm" style={{ borderBottom: '1px solid #e2ecf9' }}>
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-10 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Logo variant="blue" height={32} />
            <span className="hidden sm:inline-block text-xs font-bold uppercase tracking-widest text-gray-400 px-2 py-1 rounded"
                  style={{ background: '#f1f5f9' }}>
              Admin
            </span>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full" style={{ background: '#dcfce7', color: '#15803d' }}>
              <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
              {activeViewers.length} live
            </div>
            <span className="text-sm text-gray-600 hidden md:inline">
              {user.name} <span className="text-gray-400">· {user.email}</span>
            </span>
            <button
              onClick={logout}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm text-gray-600 hover:bg-gray-100 transition-colors"
            >
              <LogOut className="w-4 h-4" /> Sign out
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-10 py-8">

        {/* ── Page title ── */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mb-6">
          <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 mb-1" style={{ fontFamily: 'Playfair Display, serif' }}>
            Owner Dashboard
          </h1>
          <p className="text-sm text-gray-500">{activeTab.blurb}</p>
        </motion.div>

        {/* ── Tabs ── */}
        <div className="mb-8 flex gap-2 overflow-x-auto pb-1">
          {TABS.map(t => {
            const Icon = t.icon
            const on = t.id === tab
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => openTab(t.id)}
                className={`inline-flex items-center gap-2 px-5 py-3 rounded-2xl text-sm font-semibold whitespace-nowrap transition-colors border ${
                  on ? 'text-white border-transparent shadow-md' : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                }`}
                style={on ? { background: 'linear-gradient(135deg, #0047AB, #1a6fd4)' } : undefined}
              >
                <Icon className="w-4 h-4" /> {t.label}
              </button>
            )
          })}
        </div>

        {tab === 'news' && <NewsPanel />}
        {tab === 'levels' && <StoreLevelsPanel />}
        {tab === 'modules' && <ModulesPanel />}
        {tab === 'team' && <TeamPanel />}
        {tab === 'orders' && <OrdersPanel />}
        {tab === 'bookings' && <BookingsPanel />}
        {tab === 'new' && <NewSignups users={allUsers} activeViewers={activeViewers} loading={loading} />}

        {tab === 'students' && (<>
        {/* ── Stat cards ── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <StatCard
            icon={Activity}
            label="Active Viewers"
            value={activeViewers.length.toString()}
            sub="on the site in the last 3 min"
            gradient="linear-gradient(135deg, #16a34a, #22c55e)"
            light={false}
          />
          <StatCard
            icon={Users}
            label="Registered Students"
            value={allUsers.length.toString()}
            sub="total registered accounts"
            gradient="linear-gradient(135deg, #0047AB, #1a6fd4)"
            light={false}
          />
          <StatCard
            icon={Users}
            label="Joined this week"
            value={allUsers.filter(u => u.registeredAt && Date.now() - new Date(u.registeredAt).getTime() < 7 * 864e5).length.toString()}
            sub="new accounts in the last 7 days"
            gradient="linear-gradient(135deg, #7c3aed, #a855f7)"
            light={false}
          />
          <StatCard
            icon={Users}
            label="Returning students"
            value={allUsers.filter(u => u.isReturningStudent === true).length.toString()}
            sub="said they studied with us before"
            gradient="linear-gradient(135deg, #ea580c, #f59e0b)"
            light={false}
          />
        </div>

        {/* ── All users list grouped by major ── */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
                    className="mt-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-2xl font-bold text-gray-900" style={{ fontFamily: 'Playfair Display, serif' }}>
                All registered users
              </h2>
              <p className="text-xs text-gray-400 mt-0.5">{allUsers.length} total users across majors</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setOpenGroups(openGroups.size ? new Set() : new Set(MAJOR_GROUPS.map(g => g.id)))}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold border border-gray-200 text-gray-700 bg-white hover:bg-gray-50">
              {openGroups.size ? 'Close all' : 'Open all'}
            </button>
            <button type="button" onClick={() => downloadStudents(allUsers)} disabled={!allUsers.length}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
              style={{ background: '#107c41' }}>
              <Download className="w-4 h-4" /> Download Excel
            </button>
            </div>
          </div>

          {groupedUsers.map(group => {
            const open = openGroups.has(group.id)
            const fresh = group.users.filter(isNew).length
            return (
            <div key={group.id} className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <button type="button" onClick={() => toggleGroup(group.id)} aria-expanded={open}
                className="w-full px-5 sm:px-6 py-5 flex flex-wrap items-center justify-between gap-3 text-left hover:bg-slate-50/60 transition-colors"
                style={open ? { borderBottom: '1px solid #f1f5f9' } : undefined}>
                <span className="flex items-center gap-3">
                  <ChevronDown className={`w-5 h-5 text-gray-400 transition-transform ${open ? '' : '-rotate-90'}`} />
                  <span className="font-bold text-gray-900" style={{ fontFamily: 'Playfair Display, serif' }}>{group.title}</span>
                </span>
                <span className="flex items-center gap-2">
                  {fresh > 0 && (
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-purple-50 text-purple-700 border border-purple-100">
                      {fresh} new this week
                    </span>
                  )}
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-50 text-primary border border-blue-100">
                    {group.users.length} student{group.users.length !== 1 ? 's' : ''}
                  </span>
                </span>
              </button>
              {!open ? null : group.users.length === 0 ? (
                <div className="p-6 text-center text-xs text-gray-400">
                  No students registered in this group yet.
                </div>
              ) : (
                <UserTable users={group.users} activeViewers={activeViewers} />
              )}
            </div>
            )
          })}
        </motion.div>
        </>)}
      </div>
    </div>
  )
}

/* ── helpers ─────────────────────────────────── */
function StatCard({ icon: Icon, label, value, sub, gradient, light = false, border = false, iconBg, iconColor }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-2xl p-5 relative overflow-hidden card-hover"
      style={{
        background: gradient,
        border: border ? '1px solid #e2ecf9' : 'none',
      }}
    >
      <div
        className="w-11 h-11 rounded-xl flex items-center justify-center mb-3"
        style={{
          background: light ? iconBg : 'rgba(255,255,255,0.18)',
          color:       light ? iconColor : '#ffffff',
        }}
      >
        <Icon className="w-5 h-5" />
      </div>
      <p className={`text-3xl font-bold mb-0.5 ${light ? 'text-gray-900' : 'text-white'}`}>{value}</p>
      <p className={`text-sm font-semibold ${light ? 'text-gray-700' : 'text-white/90'}`}>{label}</p>
      <p className={`text-xs ${light ? 'text-gray-400' : 'text-white/55'}`}>{sub}</p>
    </motion.div>
  )
}

/* One table of students, used by the department lists and the New sign-ups tab. */
function UserTable({ users, activeViewers, showDepartment = false }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead style={{ background: '#f8faff' }}>
          <tr className="text-left text-xs text-gray-500 uppercase tracking-wider">
            <th className="px-6 py-3 font-semibold whitespace-nowrap">Name / Email</th>
            {showDepartment && <th className="px-6 py-3 font-semibold whitespace-nowrap">Department</th>}
            <th className="px-6 py-3 font-semibold whitespace-nowrap">Major</th>
            <th className="px-6 py-3 font-semibold whitespace-nowrap">WhatsApp</th>
            <th className="px-6 py-3 font-semibold whitespace-nowrap">Returning</th>
            <th className="px-6 py-3 font-semibold whitespace-nowrap">Referral</th>
            <th className="px-6 py-3 font-semibold whitespace-nowrap">High School</th>
            <th className="px-6 py-3 font-semibold whitespace-nowrap">Status</th>
            <th className="px-6 py-3 font-semibold whitespace-nowrap">Registered</th>
          </tr>
        </thead>
        <tbody>
          {users.map((u, i) => {
            const isLive = activeViewers.includes(u.email)
            const cleanPhone = u.whatsappNumber ? u.whatsappNumber.replace(/[^0-9+]/g, '') : null
            const waLink = cleanPhone ? `https://wa.me/${cleanPhone.replace('+', '')}` : null

            return (
              <tr key={u.id || u.email || i} className="border-t border-gray-100 hover:bg-slate-50/50 transition-colors">
                <td className="px-6 py-3.5 whitespace-nowrap">
                  <p className="font-medium text-gray-900 text-sm">{u.name || '—'}</p>
                  <p className="text-xs text-gray-400">{u.email}</p>
                </td>
                {showDepartment && (
                  <td className="px-6 py-3.5 whitespace-nowrap text-xs font-medium text-gray-700">{departmentOf(u)}</td>
                )}
                <td className="px-6 py-3.5 whitespace-nowrap text-xs text-gray-600">
                  {describeProgramme(u.programme, u.programmeLevel) || <span className="text-gray-400">—</span>}
                </td>
                <td className="px-6 py-3.5 whitespace-nowrap">
                  {waLink ? (
                    <a
                      href={waLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs text-emerald-600 hover:text-emerald-700 font-medium transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>{u.whatsappNumber}</span>
                    </a>
                  ) : (
                    <span className="text-xs text-gray-400">—</span>
                  )}
                </td>
                <td className="px-6 py-3.5 whitespace-nowrap">
                  {u.isReturningStudent === true ? (
                    <span className="text-xs px-2.5 py-1 rounded-full font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                      Yes
                    </span>
                  ) : u.isReturningStudent === false ? (
                    <span className="text-xs px-2.5 py-1 rounded-full font-medium bg-gray-50 text-gray-600 border border-gray-200">
                      No
                    </span>
                  ) : (
                    <span className="text-xs text-gray-400">—</span>
                  )}
                </td>
                <td className="px-6 py-3.5 whitespace-nowrap">
                  {u.referralSource ? (
                    <span className="text-xs px-2.5 py-1 rounded-full font-medium bg-blue-50 text-blue-700 border border-blue-100">
                      {formatReferral(u.referralSource)}
                    </span>
                  ) : (
                    <span className="text-xs text-gray-400">—</span>
                  )}
                </td>
                <td className="px-6 py-3.5 whitespace-nowrap">
                  {u.highSchoolSystem ? (
                    <span className="text-xs px-2.5 py-1 rounded-full font-medium bg-purple-50 text-purple-700 border border-purple-100">
                      {formatHighSchool(u.highSchoolSystem)}
                    </span>
                  ) : (
                    <span className="text-xs text-gray-400">—</span>
                  )}
                </td>
                <td className="px-6 py-3.5 whitespace-nowrap">
                  {u.isAdmin ? (
                    <span className="text-xs px-2 py-1 rounded-full font-medium" style={{ background: '#fef3c7', color: '#92400e' }}>Admin</span>
                  ) : isLive ? (
                    <span className="flex items-center gap-1.5 text-xs px-2 py-1 rounded-full font-medium w-fit" style={{ background: '#dcfce7', color: '#15803d' }}>
                      <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                      Online
                    </span>
                  ) : (
                    <span className="text-xs text-gray-400">Offline</span>
                  )}
                </td>
                <td className="px-6 py-3.5 text-gray-500 text-xs whitespace-nowrap">
                  {showDepartment ? dateText(u.registeredAt) : new Date(u.registeredAt).toLocaleDateString()}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
