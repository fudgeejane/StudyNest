import { useCallback, useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Library, SearchX, UploadCloud } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { usePreferences } from '@/context/ThemeContext'
import { useBrowseNotes } from '@/hooks/useBrowseNotes'
import { useDebounce } from '@/hooks/useDebounce'
import { CATEGORIES, SORT_OPTIONS, SUBJECTS } from '@/lib/constants'
import { toDate } from '@/lib/utils'
import PageTransition from '@/components/common/PageTransition'
import EmptyState from '@/components/common/EmptyState'
import ErrorState from '@/components/common/ErrorState'
import BackendSetupNotice from '@/components/common/BackendSetupNotice'
import NoteFilters from '@/components/notes/NoteFilters'
import NoteGrid from '@/components/notes/NoteGrid'
import { Button } from '@/components/ui/button'

const ALL = 'all'
const SORT_VALUES = SORT_OPTIONS.map((option) => option.value)

/**
 * Browse page. Filters are stored in the URL (?q=&subject=&category=&sort=)
 * so searches can be bookmarked and shared.
 */
export default function Home() {
  const { user, authReady } = useAuth()
  const { defaultSort } = usePreferences()
  const { notes, loading, error, reload } = useBrowseNotes()
  const [searchParams, setSearchParams] = useSearchParams()

  const search = searchParams.get('q') || ''
  const subjectParam = searchParams.get('subject') || ''
  const categoryParam = searchParams.get('category') || ''
  const sortParam = searchParams.get('sort') || ''

  const subject = SUBJECTS.includes(subjectParam) ? subjectParam : ALL
  const category = CATEGORIES.includes(categoryParam) ? categoryParam : ALL
  const sort = SORT_VALUES.includes(sortParam) ? sortParam : defaultSort

  const debouncedSearch = useDebounce(search, 200)

  const updateParams = useCallback(
    (updates) => {
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current)
          Object.entries(updates).forEach(([key, value]) => {
            const isDefault =
              value === '' || value === null || value === undefined || value === ALL || (key === 'sort' && value === defaultSort)
            if (isDefault) next.delete(key)
            else next.set(key, value)
          })
          return next
        },
        { replace: true },
      )
    },
    [defaultSort, setSearchParams],
  )

  const clearFilters = useCallback(() => {
    setSearchParams({}, { replace: true })
  }, [setSearchParams])

  const hasActiveFilters =
    Boolean(search.trim()) || subject !== ALL || category !== ALL || sort !== defaultSort

  const filteredNotes = useMemo(() => {
    const needle = debouncedSearch.trim().toLowerCase()
    const matches = notes.filter((note) => {
      const title = (note.title || '').toLowerCase()
      const noteSubject = (note.subject || '').toLowerCase()
      const matchesSearch = !needle || title.includes(needle) || noteSubject.includes(needle)
      const matchesSubject = subject === ALL || note.subject === subject
      const matchesCategory = category === ALL || note.category === category
      return matchesSearch && matchesSubject && matchesCategory
    })

    const time = (note) => toDate(note.createdAt)?.getTime() || 0

    return matches.sort((a, b) => {
      if (sort === 'oldest') return time(a) - time(b)
      if (sort === 'popular') return (b.downloads || 0) - (a.downloads || 0) || time(b) - time(a)
      return time(b) - time(a)
    })
  }, [notes, debouncedSearch, subject, category, sort])

  return (
    <PageTransition>
      <div className="container py-8 sm:py-12 min-h-[100vh]">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
              Browse notes
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground sm:text-base">
              Lecture notes, reviewers, and study guides shared by students. Search by title, narrow
              it down by subject or category, and download what you need.
            </p>
          </div>
          <Button asChild size="lg" className="self-start sm:self-auto">
            <Link to="/upload">
              <UploadCloud />
              Share your notes
            </Link>
          </Button>
        </div>

        <div className="mt-12 space-y-8">
          <NoteFilters
            search={search}
            onSearchChange={(value) => updateParams({ q: value })}
            subject={subject}
            onSubjectChange={(value) => updateParams({ subject: value })}
            category={category}
            onCategoryChange={(value) => updateParams({ category: value })}
            sort={sort}
            onSortChange={(value) => updateParams({ sort: value })}
            onReset={clearFilters}
            hasActiveFilters={hasActiveFilters}
          />

        

          {!authReady ? (
            <BackendSetupNotice />
          ) : error ? (
            <ErrorState
              title="Couldn’t load notes"
              message={error}
              onRetry={reload}
            />
          ) : (
            <NoteGrid
              notes={filteredNotes}
              loading={loading}
              user={user}
              emptyState={
                notes.length === 0 ? (
                  <EmptyState
                    icon={Library}
                    title="No notes have been shared yet"
                    description="Be the first to help out your classmates. Upload a reviewer or lecture note and it will show up here right away."
                    action={
                      <Button asChild>
                        <Link to={user ? '/upload' : '/register'}>
                          <UploadCloud />
                          {user ? 'Upload the first note' : 'Create an account to upload'}
                        </Link>
                      </Button>
                    }
                  />
                ) : (
                  <EmptyState
                    icon={SearchX}
                    title="No notes match your filters"
                    description="Try a different keyword, or clear a filter or two to see more results."
                    action={
                      <Button variant="outline" onClick={clearFilters}>
                        Clear all filters
                      </Button>
                    }
                  />
                )
              }
            />
          )}
        </div>
      </div>
    </PageTransition>
  )
}
