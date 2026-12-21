import { Suspense } from 'react'
import { AnimatePresence } from 'framer-motion'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Toaster } from 'sonner'
import { NotificationsProvider } from '@/hooks/useNotifications'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import ProtectedRoute from '@/components/layout/ProtectedRoute'
import ScrollToTop from '@/components/common/ScrollToTop'
import Landing from '@/pages/Landing'
import Login from '@/pages/Login'
import Register from '@/pages/Register'
import ForgotPassword from '@/pages/ForgotPassword'
import VerifyEmail from '@/pages/VerifyEmail'
import ResetPassword from '@/pages/ResetPassword'
import Home from '@/pages/Home'
import Upload from '@/pages/Upload'
import NoteDetails from '@/pages/NoteDetails'
import Dashboard from '@/pages/Dashboard'
import Notifications from '@/pages/Notifications'
import Settings from '@/pages/Settings'
import AccountSettings from '@/pages/AccountSettings'
import ProfileSettings from '@/pages/ProfileSettings'
import PublicProfile from '@/pages/PublicProfile'
import Terms from '@/pages/Terms'
import Privacy from '@/pages/Privacy'
import Contact from '@/pages/Contact'
import Help from '@/pages/Help'
import PreferencesSection from '@/pages/settings/PreferencesSection'
import HelpCenterSection from '@/pages/settings/HelpCenterSection'
import ContactSection from '@/pages/settings/ContactSection'
import LegalSettingsSection from '@/pages/settings/LegalSettingsSection'
import TermsOfService from '@/components/legal/TermsOfService'
import PrivacyPolicy from '@/components/legal/DataPractices'
import NotFound from '@/pages/NotFound'
import PageLoader from '@/components/common/Loader'
import { useAuth } from '@/context/AuthContext'
import Seo from '@/components/common/Seo'
import { absoluteSiteUrl } from '@/components/common/Seo'

const AUTH_ROUTES = ['/login', '/register', '/forgot-password', '/verify-email', '/reset-password']

export default function App() {
  const location = useLocation()
  const { loading } = useAuth()
  const isAuthRoute = AUTH_ROUTES.includes(location.pathname)
  const isPrivateRoute =
    isAuthRoute ||
    ['/upload', '/dashboard', '/notifications', '/settings'].some(
      (route) => location.pathname === route || location.pathname.startsWith(`${route}/`),
    ) || location.pathname === '/profile'
  const knownPublicRoute =
    location.pathname === '/' ||
    location.pathname === '/home' ||
    location.pathname === '/terms' ||
    location.pathname === '/privacy' ||
    location.pathname === '/contact' ||
    location.pathname === '/help' ||
    /^\/notes\/[^/]+$/.test(location.pathname) ||
    /^\/profile\/[^/]+$/.test(location.pathname)
  const isNotFound = !knownPublicRoute && !isPrivateRoute
  const isDynamicRoute =
    /^\/notes\/[^/]+$/.test(location.pathname) ||
    /^\/profile\/[^/]+$/.test(location.pathname)
  const seoRoutes = {
    '/': {
      title: 'Free Student Notes, Reviewers & Study Guides',
      description: 'Find and share free student lecture notes, reviewers, summaries, and study guides across subjects. StudyNest is a simple platform built to help classmates study smarter together.',
    },
    '/home': {
      title: 'Browse Free Student Lecture Notes & Reviewers',
      description: 'Browse and filter free student lecture notes, reviewers, summaries, practice exams, and study guides by subject or category on the StudyNest academic study library.',
    },
    '/terms': {
      title: 'StudyNest Terms of Service for Students',
      description: 'Read the StudyNest terms of service to understand the plain-language rules for creating an account, uploading study notes, downloading files, and using the student community safely.',
    },
    '/privacy': {
      title: 'StudyNest Privacy Policy and Data Practices',
      description: 'Learn how StudyNest collects, uses, protects, retains, and manages account information, profile details, uploads, and basic site usage data for its student community.',
    },
    '/contact': {
      title: 'Contact StudyNest Student Support and Questions',
      description: 'Contact the StudyNest team with questions, feedback, account issues, technical problems, or concerns about copyrighted or inappropriate shared study materials and public profiles.',
    },
    '/help': {
      title: 'StudyNest Help Center for Student Accounts',
      description: 'Get clear answers in the StudyNest help center about creating an account, uploading notes, downloading files, account privacy, moderation, supported formats, and common platform features.',
    },
  }
  const seo = seoRoutes[location.pathname]
  const breadcrumbItems =
    location.pathname !== '/'
      ? [
          { name: 'Home', item: absoluteSiteUrl('/') },
          { name: seo?.title || 'Page', item: absoluteSiteUrl(location.pathname) },
        ]
      : null
  const jsonLd = breadcrumbItems
    ? {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'Organization',
            name: 'StudyNest',
            url: absoluteSiteUrl('/'),
            logo: absoluteSiteUrl('/logo.png'),
          },
          {
            '@type': 'WebSite',
            name: 'StudyNest',
            url: absoluteSiteUrl('/'),
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: breadcrumbItems.map((item, index) => ({
              '@type': 'ListItem',
              position: index + 1,
              name: item.name,
              item: item.item,
            })),
          },
          ...(location.pathname === '/help'
            ? [{
                '@type': 'FAQPage',
                mainEntity: [
                  {
                    '@type': 'Question',
                    name: 'How do I upload notes?',
                    acceptedAnswer: { '@type': 'Answer', text: 'Log in, go to Upload, choose your file, add a title and subject, then publish it.' },
                  },
                  {
                    '@type': 'Question',
                    name: 'Can I download notes for free?',
                    acceptedAnswer: { '@type': 'Answer', text: 'Yes. All notes on StudyNest are free to download for personal study.' },
                  },
                  {
                    '@type': 'Question',
                    name: 'Who owns the notes I upload?',
                    acceptedAnswer: { '@type': 'Answer', text: 'You keep ownership of everything you upload.' },
                  },
                  {
                    '@type': 'Question',
                    name: 'What files can I upload?',
                    acceptedAnswer: { '@type': 'Answer', text: 'PDF, DOC, DOCX, PPT, PPTX, and TXT files, up to 15 MB each.' },
                  },
                ],
              }]
            : []),
        ],
      }
    : {
        '@context': 'https://schema.org',
        '@graph': [
          { '@type': 'Organization', name: 'StudyNest', url: absoluteSiteUrl('/'), logo: absoluteSiteUrl('/logo.png') },
          { '@type': 'WebSite', name: 'StudyNest', url: absoluteSiteUrl('/') },
        ],
      }
  const routeTransitionKey =
    location.pathname === '/settings' || location.pathname.startsWith('/settings/')
      ? '/settings'
      : location.pathname

  if (loading) return <PageLoader />

  return (
    <NotificationsProvider>
      {!isDynamicRoute ? (
        <Seo
          title={seo?.title}
          description={seo?.description}
          noindex={isPrivateRoute || isNotFound}
          jsonLd={jsonLd}
        />
      ) : null}
      <Suspense fallback={<PageLoader />}>
        {/* Every page sits above the page background (z-1) and stays interactive.
            The pixel background is mounted in Landing so it only shows on "/". */}
        <div className="app-shell relative z-[1] flex flex-col">
          <ScrollToTop />
          <Navbar />

          <main className="flex flex-1 flex-col">
            <AnimatePresence mode="wait" initial={false}>
              <Routes location={location} key={routeTransitionKey}>
                <Route path="/" element={<Landing />} />
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/verify-email" element={<VerifyEmail />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="/home" element={<Home />} />
                <Route
                  path="/upload"
                  element={
                    <ProtectedRoute>
                      <Upload />
                    </ProtectedRoute>
                  }
                />
                <Route path="/notes/:noteId" element={<NoteDetails />} />
                <Route
                  path="/dashboard"
                  element={
                    <ProtectedRoute>
                      <Dashboard />
                    </ProtectedRoute>
                  }
                />
                <Route path="/profile" element={<Navigate to="/settings/profile" replace />} />
                <Route path="/profile/:uid" element={<PublicProfile />} />
                <Route
                  path="/notifications"
                  element={
                    <ProtectedRoute>
                      <Notifications />
                    </ProtectedRoute>
                  }
                />
                <Route path="/terms" element={<Terms />} />
                <Route path="/privacy" element={<Privacy />} />
                <Route path="/contact" element={<Contact />} />
                <Route path="/help" element={<Help />} />
                <Route
                  path="/settings"
                  element={
                    <ProtectedRoute>
                      <Settings />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<Navigate to="/settings/account" replace />} />
                  <Route path="profile" element={<ProfileSettings />} />
                  <Route path="account" element={<AccountSettings />} />
                  <Route path="preferences" element={<PreferencesSection />} />
                  <Route path="terms" element={<LegalSettingsSection><TermsOfService /></LegalSettingsSection>} />
                  <Route path="privacy" element={<LegalSettingsSection><PrivacyPolicy /></LegalSettingsSection>} />
                  <Route path="contact" element={<ContactSection />} />
                  <Route path="faq" element={<HelpCenterSection />} />
                  <Route path="help" element={<Navigate to="/settings/faq" replace />} />
                </Route>
                <Route path="*" element={<NotFound />} />
              </Routes>
            </AnimatePresence>
          </main>

          {!isAuthRoute ? <Footer /> : null}

          <Toaster
            position="top-center"
            closeButton
            toastOptions={{ className: 'font-sans' }}
          />
        </div>
      </Suspense>
    </NotificationsProvider>
  )
}
