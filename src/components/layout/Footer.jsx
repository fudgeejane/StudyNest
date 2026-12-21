import { Link } from 'react-router-dom'
import { Heart } from 'lucide-react'
import { SITE_NAME, SITE_TAGLINE } from '@/lib/constants'
import Logo from '@/components/common/Logo'

const EXPLORE_LINKS = [
  { to: '/home', label: 'Browse notes' },
  { to: '/home?category=Reviewer', label: 'Reviewers' },
  { to: '/upload', label: 'Upload notes' },
]

const ACCOUNT_LINKS = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/settings/account', label: 'Account settings' },
  { to: '/settings/preferences', label: 'Preferences' },
  { to: '/notifications', label: 'Notifications' },
]

export default function Footer() {
  const year = new Date().getFullYear()

  return (
    <footer className="site-footer mt-auto border-t">
      <div className="container py-12">
        <div className="flex flex-col gap-10 md:flex-row md:items-start md:justify-between">
          <div className="max-w-sm">
            <Logo />
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              {SITE_NAME} is a simple space where students share lecture notes, reviewers, and study
              guides — so everyone can study smarter, together.
            </p>
          </div>

          <div className="flex gap-16">
            <nav aria-label="Explore">
              <h2 className="text-xs font-medium text-foreground">Explore</h2>
              <ul className="mt-3 space-y-2 text-sm">
                {EXPLORE_LINKS.map((link) => (
                  <li key={link.label}>
                    <Link
                      to={link.to}
                      className="text-muted-foreground transition-colors hover:text-foreground"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            <nav aria-label="Account">
              <h2 className="text-xs font-medium text-foreground">Account</h2>
              <ul className="mt-3 space-y-2 text-sm">
                {ACCOUNT_LINKS.map((link) => (
                  <li key={link.to}>
                    <Link
                      to={link.to}
                      className="text-muted-foreground transition-colors hover:text-foreground"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            <nav aria-label="Legal">
              <h2 className="text-xs font-medium text-foreground">Legal</h2>
              <ul className="mt-3 space-y-2 text-sm">
                <li key="terms">
                  <Link
                    to="/terms"
                    className="text-muted-foreground transition-colors hover:text-foreground"
                  >
                    Terms of Service
                  </Link>
                </li>
                <li key="privacy">
                  <Link
                    to="/privacy"
                    className="text-muted-foreground transition-colors hover:text-foreground"
                  >
                    Privacy Policy
                  </Link>
                </li>
                <li key="contact">
                  <Link
                    to="/contact"
                    className="text-muted-foreground transition-colors hover:text-foreground"
                  >
                    Contact
                  </Link>
                </li>
              </ul>
            </nav>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {year} {SITE_NAME}. {SITE_TAGLINE}
          </p>
          <p className="flex items-center gap-1.5">
            Built for students with <Heart className="h-3.5 w-3.5 fill-current" />
          </p>
        </div>
      </div>
    </footer>
  )
}
