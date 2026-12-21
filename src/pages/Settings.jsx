import { AnimatePresence } from 'framer-motion'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  FileText,
  HelpCircle,
  KeyRound,
  Mail,
  ShieldCheck,
  SlidersHorizontal,
  UserRound,
} from 'lucide-react'
import PageTransition from '@/components/common/PageTransition'
import { cn } from '@/lib/utils'

const GROUPS = [
  {
    label: 'Settings',
    sections: [
      { to: 'account', label: 'Account', Icon: KeyRound },
      { to: 'profile', label: 'Profile', Icon: UserRound },
      { to: 'preferences', label: 'Preferences', Icon: SlidersHorizontal },
    ],
  },
  {
    label: 'Support and legal',
    sections: [
      { to: 'faq', label: 'FAQ', Icon: HelpCircle },
      { to: 'contact', label: 'Contact', Icon: Mail },
      { to: 'terms', label: 'Terms of service', Icon: FileText },
      { to: 'privacy', label: 'Privacy policy', Icon: ShieldCheck },
    ],
  },
]

const PAGE_META = {
  account: ['Account', 'Manage sign-in and password.'],
  profile: ['Profile', 'Manage your public profile.'],
  preferences: ['Preferences', "Adjust StudyNest's appearance."],
  faq: ['FAQ', 'Frequently asked questions.'],
  contact: ['Contact', 'Send a message to our team.'],
  terms: ['Terms of service', 'Rules for using StudyNest.'],
  privacy: ['Privacy policy', 'How we handle your data.'],
}

export default function Settings() {
  const location = useLocation()
  const section = location.pathname.split('/').filter(Boolean).pop() || 'account'
  const [title, description] = PAGE_META[section] || PAGE_META.account

  return (
    <PageTransition>
      <div className="min-h-[100vh] flex-1">
        <div className="mx-auto grid w-full max-w-5xl grid-cols-1 items-start gap-6 px-5 py-8 sm:py-10 lg:grid-cols-[240px_minmax(0,720px)]">
          <aside className="min-w-0 lg:sticky lg:top-24">
            <nav aria-label="Settings navigation" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-1">
              {GROUPS.map((group) => (
                <section key={group.label} aria-labelledby={`settings-group-${group.label.replaceAll(' ', '-')}`} className={`border-b last:border-b-0 pb-2`}>
                  <h2
                    id={`settings-group-${group.label.replaceAll(' ', '-')}`}
                    className="mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
                  >
                    {group.label}
                  </h2>
                  <div className="grid gap-1">
                    {group.sections.map(({ to, label, Icon }) => (
                      <NavLink
                        key={to}
                        to={`/settings/${to}`}
                        className={({ isActive }) =>
                          cn(
                            'flex min-h-[44px] items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                            isActive
                              ? 'bg-blue-500/10 dark:bg-blue-500/20'
                              : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                          )
                        }
                      >
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="min-w-0">{label}</span>
                      </NavLink>
                    ))}
                  </div>
                </section>
              ))}
            </nav>
          </aside>

          <main className="min-w-0 w-full max-w-[720px]">
            <header className="settings-page-header">
              <h1 className="settings-page-title">{title}</h1>
              <p className="settings-page-description">{description}</p>
            </header>
            <div className="mt-6 min-w-0">
              <AnimatePresence mode="wait" initial={false}>
                <PageTransition key={location.pathname}>
                  <Outlet />
                </PageTransition>
              </AnimatePresence>
            </div>
          </main>
        </div>
      </div>
    </PageTransition>
  )
}
