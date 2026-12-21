import { Link } from 'react-router-dom'
import { Search, ShieldCheck, UploadCloud } from 'lucide-react'

const HIGHLIGHTS = [
  {
    icon: UploadCloud,
    title: 'Share what you know',
    text: 'Upload PDFs, slides, and documents with a subject and category.',
  },
  {
    icon: Search,
    title: 'Find it in seconds',
    text: 'Search by title, filter by subject or category, and sort by date.',
  },
  {
    icon: ShieldCheck,
    title: 'Yours stays yours',
    text: 'Only you can edit or delete the notes you upload.',
  },
]

/** Two-column shell for the Login, Register, and Forgot Password pages. */
export default function AuthLayout({ children }) {
  return (
    <div className="container flex flex-1 items-center justify-center py-10 sm:py-16">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-lg border bg-card lg:grid-cols-[1.05fr_1fr]">
        <div className="px-6 py-8 sm:px-10 sm:py-12 lg:px-12">{children}</div>

        <aside className="hidden border-l bg-muted/40 p-10 lg:flex lg:flex-col lg:justify-between">
          <div>
            <Link to="/" className="inline-flex items-center gap-2.5" aria-label="StudyNest home">
              <img src="/logo.png" alt="" width="36" height="36" className="h-9 w-9 object-contain" />
              <span className="font-display text-lg font-semibold tracking-tight">StudyNest</span>
            </Link>

            <h2 className="mt-14 max-w-sm font-display text-2xl font-semibold leading-snug tracking-tight">
              The best study guide is the one you share.
            </h2>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">
              Join a library built by students, for students. Every reviewer you upload helps a
              classmate get through the next exam.
            </p>

            <ul className="mt-10 space-y-6">
              {HIGHLIGHTS.map((item) => (
                <li key={item.title} className="flex gap-3.5">
                  <item.icon className="mt-0.5 h-[18px] w-[18px] shrink-0 text-primary-ink" strokeWidth={1.75} />
                  <div>
                    <p className="text-sm font-medium">{item.title}</p>
                    <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">
                      {item.text}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <p className="mt-10 text-xs text-muted-foreground">
            Free for students · No ads · Built with care
          </p>
        </aside>
      </div>
    </div>
  )
}
