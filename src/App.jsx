import { lazy, Suspense } from 'react'
import { Routes, Route, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'

import Navbar          from './components/Navbar'
import Footer          from './components/Footer'
import WhatsAppButton  from './components/WhatsAppButton'
import CartButton      from './components/CartButton'
import { useCart }     from './lib/cart'
import { useCartSync } from './lib/cartSync'
import { useAuth }     from './contexts/AuthContext'
import InstallApp      from './components/InstallApp'
import ProtectedRoute  from './components/ProtectedRoute'
import ScrollProgress  from './components/ScrollProgress'
import BackToTop       from './components/BackToTop'
import ScrollToTop     from './components/ScrollToTop'
import ErrorBoundary   from './components/ErrorBoundary'

import Home            from './pages/Home'

/* Every page but the home page loads only when someone opens it, so the
   first visit downloads far less, which matters most on mobile data.
   After a new version goes live, a tab left open may ask for a page file that
   no longer exists; reload once to pick up the new version instead of failing. */
function page(load) {
  return lazy(() => load().then((m) => {
    sessionStorage.removeItem('nexus-page-reload')
    return m
  }).catch((err) => {
    if (!sessionStorage.getItem('nexus-page-reload')) {
      sessionStorage.setItem('nexus-page-reload', '1')
      window.location.reload()
      return new Promise(() => {})
    }
    throw err
  }))
}
const Store         = page(() => import('./pages/Store'))
const Team          = page(() => import('./pages/Team'))
const Contact       = page(() => import('./pages/Contact'))
const StopEmails    = page(() => import('./pages/StopEmails'))
const Login         = page(() => import('./pages/Login'))
const Admin         = page(() => import('./pages/Admin'))
const Legal         = page(() => import('./pages/Legal'))
const CourseDetail  = page(() => import('./pages/CourseDetail'))
const GpaCalculator = page(() => import('./pages/GpaCalculator'))
const MyModules     = page(() => import('./pages/MyModules'))
const Book          = page(() => import('./pages/Book'))

function PageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: '#f8faff' }}>
      <span className="w-8 h-8 rounded-full border-2 border-blue-200 border-t-blue-700 animate-spin" aria-label="Loading" />
    </div>
  )
}

function PageTransition({ children }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  )
}

export default function App() {
  const location = useLocation()
  useCartSync(useCart(), useAuth().user)

  // Hide global chrome inside fullscreen flows
  const noChrome =
    location.pathname.startsWith('/admin-nexus') ||
    location.pathname === '/login'
  const noNavFooter = noChrome
  const booking = location.pathname.startsWith('/book/')

  return (
    <div className="min-h-screen bg-white">
      <ScrollToTop />
      {!noNavFooter && <ScrollProgress />}
      {!noNavFooter && <Navbar />}

      <AnimatePresence mode="wait" initial={false}>
        <ErrorBoundary resetKey={location.pathname}>
        <Suspense fallback={<PageLoader />}>
        <Routes location={location} key={location.pathname}>

          {/* ── Public ── */}
          <Route path="/"        element={<PageTransition><Home /></PageTransition>} />
          <Route path="/team"    element={<PageTransition><Team /></PageTransition>} />
          <Route path="/contact" element={<PageTransition><Contact /></PageTransition>} />
          <Route path="/stop-emails" element={<PageTransition><StopEmails /></PageTransition>} />
          <Route path="/login"   element={<PageTransition><Login /></PageTransition>} />
          <Route path="/privacy"       element={<PageTransition><Legal /></PageTransition>} />
          <Route path="/terms"         element={<PageTransition><Legal /></PageTransition>} />
          <Route path="/refund-policy" element={<PageTransition><Legal /></PageTransition>} />

          {/* ── Protected (any logged-in user) ── */}
          {/* Store — all three URL levels + legacy aliases */}
          <Route path="/store"                              element={<ProtectedRoute><PageTransition><Store /></PageTransition></ProtectedRoute>} />
          <Route path="/store/:university/:subject"         element={<ProtectedRoute><PageTransition><Store /></PageTransition></ProtectedRoute>} />
          <Route path="/store/:university/:subject/:track"  element={<ProtectedRoute><PageTransition><Store /></PageTransition></ProtectedRoute>} />
          <Route path="/booking"                            element={<ProtectedRoute><PageTransition><Store /></PageTransition></ProtectedRoute>} />
          <Route path="/courses"                            element={<ProtectedRoute><PageTransition><Store /></PageTransition></ProtectedRoute>} />
          {/* Free GPA calculator (members only) */}
          <Route path="/gpa-calculator"                     element={<ProtectedRoute><PageTransition><GpaCalculator /></PageTransition></ProtectedRoute>} />

          {/* Booking form for one level's cart */}
          <Route path="/book/:subject/:track"              element={<ProtectedRoute><PageTransition><Book /></PageTransition></ProtectedRoute>} />

          {/* The student's own folders */}
          <Route path="/my-modules"                         element={<ProtectedRoute><PageTransition><MyModules /></PageTransition></ProtectedRoute>} />

          {/* Module detail */}
          <Route path="/module/:courseId"                   element={<ProtectedRoute><PageTransition><CourseDetail /></PageTransition></ProtectedRoute>} />


          {/* ── Admin only ── */}
          <Route path="/admin-nexus" element={<ProtectedRoute adminOnly><Admin /></ProtectedRoute>} />

          {/* ── 404 ── */}
          <Route path="*" element={
            <PageTransition>
              <div className="min-h-screen flex flex-col items-center justify-center text-center px-4 pt-20">
                <p className="text-8xl mb-6">📚</p>
                <h1 className="text-4xl font-bold text-gray-900 mb-4" style={{ fontFamily: 'Playfair Display, serif' }}>
                  Page not found
                </h1>
                <p className="text-gray-500 mb-8">The page you're looking for doesn't exist.</p>
                <a href="/" className="btn-primary">Go Home</a>
              </div>
            </PageTransition>
          } />
        </Routes>
        </Suspense>
        </ErrorBoundary>
      </AnimatePresence>

      {!noNavFooter && <Footer />}
      {!noChrome     && <BackToTop />}
      {!noChrome     && <WhatsAppButton />}
      {!noChrome && !booking && <CartButton />}
      {!noChrome     && <InstallApp />}
    </div>
  )
}
