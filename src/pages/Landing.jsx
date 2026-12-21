import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import {
  ArrowRight,
  Atom,
  BookOpen,
  Brain,
  Briefcase,
  Calculator,
  Cog,
  Download,
  Globe,
  GraduationCap,
  Landmark,
  Languages,
  Library,
  MonitorSmartphone,
  Palette,
  Scale,
  Search,
  Shapes,
  Stethoscope,
  UploadCloud,
  UserPlus,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { fetchNotesCount, fetchRecentNotes } from '@/services/notes'
import { ACCEPTED_FILE_EXTENSIONS, SUBJECTS } from '@/lib/constants'
import { getErrorMessage } from '@/lib/utils'
import PageTransition from '@/components/common/PageTransition'
import GridBackground from '@/components/common/GridBackground'
import EmptyState from '@/components/common/EmptyState'
import ErrorState from '@/components/common/ErrorState'
import BackendSetupNotice from '@/components/common/BackendSetupNotice'
import NoteGrid from '@/components/notes/NoteGrid'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'

const SUBJECT_ICONS = {
  Mathematics: Calculator,
  Science: Atom,
  English: BookOpen,
  Filipino: Languages,
  'Social Studies': Globe,
  History: Landmark,
  'Computer Science': MonitorSmartphone,
  Engineering: Cog,
  'Business & Accountancy': Briefcase,
  Psychology: Brain,
  Law: Scale,
  'Medicine & Nursing': Stethoscope,
  Education: GraduationCap,
  'Arts & Design': Palette,
  Other: Shapes,
}

const HOW_IT_WORKS = [
  {
    icon: UserPlus,
    title: 'Create your account',
    description: 'Sign up in seconds with your email. No fees, no clutter — just a place for your study materials.',
  },
  {
    icon: UploadCloud,
    title: 'Upload notes & reviewers',
    description: 'Share PDFs, slides, and documents with a title, subject, and category so classmates can find them.',
  },
  {
    icon: Download,
    title: 'Search, download & learn',
    description: 'Browse by subject or category, grab what you need, and study a little smarter for the next exam.',
  },
]

export default function Landing() {
  const navigate = useNavigate()
  const { user, authReady } = useAuth()
  const [query, setQuery] = useState('')
  const [recentNotes, setRecentNotes] = useState([])
  const [totalNotes, setTotalNotes] = useState(0)
  const [loading, setLoading] = useState(authReady)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (!authReady) return undefined
    let active = true

    Promise.allSettled([fetchRecentNotes(3), fetchNotesCount()]).then(([recent, count]) => {
      if (!active) return
      if (recent.status === 'fulfilled') {
        setRecentNotes(recent.value)
        setError('')
      } else {
        setError(getErrorMessage(recent.reason, "We couldn't load the latest notes right now."))
      }
      if (count.status === 'fulfilled') setTotalNotes(count.value)
      setLoading(false)
    })

    return () => {
      active = false
    }
  }, [authReady, reloadKey])

  const handleRetry = useCallback(() => {
    setLoading(true)
    setError('')
    setReloadKey((key) => key + 1)
  }, [])

  const handleSearch = (event) => {
    event.preventDefault()
    const trimmed = query.trim()
    navigate(trimmed ? `/home?q=${encodeURIComponent(trimmed)}` : '/home')
  }

  const prefersReduced = useReducedMotion()

  // Landing motion: transform + opacity only, and a near-instant fade when the
  // visitor prefers reduced motion.
  const ease = { duration: prefersReduced ? 0.01 : 0.5, ease: 'easeOut' }
  const stagger = {
    hidden: {},
    show: { transition: { staggerChildren: prefersReduced ? 0 : 0.08 } },
  }
  const fadeUp = {
    hidden: prefersReduced ? { opacity: 0 } : { opacity: 0, y: 16 },
    show: { opacity: 1, y: 0, transition: ease },
  }
  const reveal = {
    hidden: prefersReduced ? { opacity: 0 } : { opacity: 0, y: 22 },
    show: { opacity: 1, y: 0, transition: { ...ease, duration: prefersReduced ? 0.01 : 0.55 } },
  }
  const revealItem = {
    hidden: prefersReduced ? { opacity: 0 } : { opacity: 0, y: 12 },
    show: { opacity: 1, y: 0, transition: { ...ease, duration: prefersReduced ? 0.01 : 0.35 } },
  }
  const revealOnce = { once: true, amount: 0.15 }
  const pressLift = prefersReduced ? undefined : { y: -2 }
  const pressTap = prefersReduced ? undefined : { scale: 0.98 }
  const sectionClass =
    'landing-section relative flex flex-col justify-center py-16 sm:py-20'

  return (
    <>
      {/* Static background grid + cursor glow — landing page only. Unmounts
          (and removes its listeners) as soon as the visitor leaves "/" for
          login, sign-up, browse, or any other route. */}
      <GridBackground />
      <PageTransition>
        {/* ───────────────────────── Hero ───────────────────────── */}
      <section className="landing-section relative flex flex-col justify-center overflow-hidden py-10 sm:py-14">
        <div className="container relative z-10">
          <motion.div
            variants={stagger}
            initial="hidden"
            animate="show"
            className="mx-auto w-full max-w-3xl py-2 text-center sm:py-4"
          >
            <motion.h1
              variants={fadeUp}
              className="font-display text-4xl font-semibold leading-[1.1] tracking-[-0.03em] text-foreground sm:text-5xl lg:text-6xl"
            >
              Share notes. Study smarter, together.
            </motion.h1>

            <motion.p
              variants={fadeUp}
              className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg"
            >
              A quiet, simple library of lecture notes, reviewers, and study guides uploaded by
              students like you. Find what you need, or pass your notes forward.
            </motion.p>

            <motion.form
              variants={fadeUp}
              onSubmit={handleSearch}
              role="search"
              className="mx-auto mt-9 flex max-w-xl flex-col gap-2.5 sm:flex-row"
            >
              <div className="relative flex-1">
                <Input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search by title, topic, or subject…"
                  aria-label="Search notes"
                  className="px-4 py-2 text-[15px]"
                />
              </div>
              <Button type="submit" size="lg" className="h-12 sm:px-7">
                Search
                <ArrowRight />
              </Button>
            </motion.form>

            <motion.div
              variants={fadeUp}
              className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5"
            >
              <span className="text-xs text-muted-foreground">Popular:</span>
              {SUBJECTS.slice(0, 6).map((subject) => (
                <Link
                  key={subject}
                  to={`/home?subject=${encodeURIComponent(subject)}`}
                  className="text-xs font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
                >
                  {subject}
                </Link>
              ))}
            </motion.div>

            <motion.dl
              variants={fadeUp}
              className="mx-auto mt-14 grid max-w-2xl grid-cols-2 gap-y-6  py-6 sm:grid-cols-3"
            >
              {[
                { value: loading ? '…' : totalNotes, label: 'Notes shared' },
                { value: SUBJECTS.length, label: 'Subjects' },
                { value: ACCEPTED_FILE_EXTENSIONS.length, label: 'File formats' },
              ].map((stat) => (
                <div key={stat.label} className="flex flex-col items-center">
                  <dt className="order-2 mt-1 text-xs text-muted-foreground">{stat.label}</dt>
                  <dd className="order-1 font-display text-2xl font-semibold tracking-tight text-foreground">
                    {loading && stat.label === 'Notes shared' ? (
                      <Skeleton aria-hidden="true" className="mx-auto h-8 w-14" />
                    ) : (
                      stat.value
                    )}
                  </dd>
                </div>
              ))}
            </motion.dl>
          </motion.div>
        </div>

        {/* Floating decorative circles */}
        <motion.div
          className="absolute inset-0 overflow-hidden pointer-events-none"
          animate={prefersReduced ? { rotate: 0 } : { rotate: [0, 2 * Math.PI] }}
          transition={{
            duration: prefersReduced ? 0 : 30,
            repeat: prefersReduced ? 0 : Infinity,
            ease: 'linear',
          }}
        >
          <div
            className="absolute top-1/4 left-1/4 w-16 h-16 rounded-full bg-primary/5 -translate-x-1/2 -translate-y-1/2"
          />
          <div
            className="absolute bottom-1/4 right-1/4 w-20 h-20 rounded-full bg-secondary/5 -translate-x-1/2 -translate-y-1/2"
          />
        </motion.div>
      </section>

      {/* ────────────────── Recently uploaded notes ────────────────── */}
      <section className={`${sectionClass}`}>
        <motion.div
          className="container"
          variants={stagger}
          initial="hidden"
          whileInView="show"
          viewport={revealOnce}
        >
          <motion.div
            variants={fadeUp}
            className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"
          >
            <h2 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
              Recently shared notes
            </h2>
            <Button asChild variant="link" className="h-auto self-start p-0 sm:self-auto">
              <Link to="/home">
                Browse all notes
                <ArrowRight />
              </Link>
            </Button>
          </motion.div>

          <motion.div variants={reveal}>
            {!authReady ? (
              <BackendSetupNotice />
            ) : error ? (
              <ErrorState message={error} onRetry={handleRetry} />
            ) : (
              <NoteGrid
                notes={recentNotes}
                loading={loading}
                skeletonCount={3}
                emptyState={
                  <EmptyState
                    icon={Library}
                    title="No notes here yet"
                    description="The nest is waiting for its first set of notes. Create an account and share something helpful with your classmates."
                    action={
                      <Button asChild>
                        <Link to={user ? '/upload' : '/register'}>
                          {user ? 'Upload a note' : 'Create a free account'}
                          <ArrowRight />
                        </Link>
                      </Button>
                    }
                  />
                }
              />
            )}
          </motion.div>
        </motion.div>
      </section>

      {/* ───────────────────── Browse by subject ───────────────────── */}
      <section className={sectionClass}>
        <motion.div
          className="container"
          variants={stagger}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.1 }}
        >
          <motion.div variants={fadeUp} className="mx-auto max-w-2xl text-center">
            <h2 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
              Find notes for your next class
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
              Pick a subject to jump straight into the library.
            </p>
          </motion.div>

          <div className="mx-auto items-center justify-center mt-10 grid max-w-5xl grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
            {SUBJECTS.map((subject) => {
              const Icon = SUBJECT_ICONS[subject] || BookOpen
              return (
                <motion.div
                  key={subject}
                  variants={revealItem}
                  whileHover={prefersReduced ? undefined : { y: -2 }}
                >
                  <Link
                    to={`/home?subject=${encodeURIComponent(subject)}`}
                    className="group flex h-full items-center gap-3 rounded-xl text-center border bg-card p-3.5 text-sm font-medium text-foreground transition-colors duration-200 hover:border-primary/60 hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  >

                    <span className="min-w-0 flex-1 leading-snug">{subject}</span>
                  </Link>
                </motion.div>
              )
            })}
          </div>
        </motion.div>
      </section>

      {/* ─────────────────────── How it works ─────────────────────── */}
      <section className={`${sectionClass} `}>
        <motion.div
          className="container"
          variants={stagger}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.2 }}
        >
          <motion.div variants={fadeUp} className="mx-auto max-w-2xl text-center">
            <h2 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
              From one student to another
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground sm:text-base">
              Upload your notes, browse by subject, and download what you need — all in a quiet,
              simple space built for students.
            </p>
          </motion.div>

          <div className="mt-10 grid gap-4 md:gap-8 md:grid-cols-3 max-w-4xl mx-auto">
            {HOW_IT_WORKS.map((step, index) => (
              <motion.div
                key={step.title}
                variants={revealItem}
                className="relative pt-5 "
              >
                {/* Accent rule draws in from the left as the step appears. */}
                <motion.span
                  aria-hidden="true"
                  className="absolute left-0 top-[-1px] h-[2px] w-full origin-left bg-primary"
                  initial={{ scaleX: prefersReduced ? 1 : 0 }}
                  whileInView={{ scaleX: 1 }}
                  viewport={{ once: true, amount: 0.6 }}
                  transition={{
                    duration: prefersReduced ? 0 : 0.7,
                    delay: prefersReduced ? 0 : index * 0.12,
                    ease: 'easeOut',
                  }}
                />
                <h3 className="mt-3 font-display text-lg font-semibold">{step.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{step.description}</p>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </section>

      {/* ─────────────────────────── CTA ─────────────────────────── */}
      <section className={`py-24`}>
        <motion.div
          className="container bg-card rounded-[20px] border border-border p-8 sm:p-12 lg:p-16"
          variants={stagger}
          initial="hidden"
          whileInView="show"
          viewport={revealOnce}
        >
          <div className="mx-auto max-w-2xl text-center">
            <motion.h2
              variants={fadeUp}
              className="font-display text-2xl font-semibold tracking-tight sm:text-4xl"
            >
              Great notes deserve a bigger audience.
            </motion.h2>
            <motion.p
              variants={fadeUp}
              className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base"
            >
              Upload your reviewers, help a classmate out, and build a study library that grows
              every semester.
            </motion.p>
            <motion.div
              variants={fadeUp}
              className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row"
            >
              <motion.div
                whileHover={pressLift}
                whileTap={pressTap}
                className="w-full sm:w-auto"
              >
                <Button asChild size="lg" className="w-full sm:w-auto">
                  <Link to={user ? '/upload' : '/register'}>
                    {user ? 'Upload notes' : 'Create a free account'}
                    <ArrowRight />
                  </Link>
                </Button>
              </motion.div>
              <motion.div
                whileHover={pressLift}
                whileTap={pressTap}
                className="w-full sm:w-auto"
              >
                <Button asChild size="lg" variant="outline" className="w-full sm:w-auto">
                  <Link to={user ? '/dashboard' : '/home'}>
                    {user ? 'Go to dashboard' : 'Browse notes first'}
                    <ArrowRight />
                  </Link>
                </Button>
              </motion.div>
            </motion.div>
          </div>
        </motion.div>
        </section>
      </PageTransition>
    </>
  )
}