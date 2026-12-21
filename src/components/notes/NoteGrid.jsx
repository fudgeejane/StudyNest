import { Skeleton } from '@/components/ui/skeleton'
import NoteCard from './NoteCard'

export function NoteCardSkeleton() {
  return (
    <div className="flex h-full flex-col rounded-lg border bg-card p-5">
      <div className="flex items-start justify-between">
        <Skeleton className="h-12 w-12 rounded-lg" />
        <Skeleton className="h-5 w-20 rounded-full" />
      </div>
      <div className="mt-5 space-y-2.5">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-5 w-11/12" />
        <Skeleton className="h-5 w-3/4" />
        <Skeleton className="mt-3 h-3.5 w-full" />
        <Skeleton className="h-3.5 w-5/6" />
      </div>
      <div className="mt-6 flex items-center justify-between border-t pt-4">
        <div className="flex items-center gap-2.5">
          <Skeleton className="h-8 w-8 rounded-full" />
          <div className="space-y-1.5">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-2.5 w-16" />
          </div>
        </div>
        <Skeleton className="h-9 w-9 rounded-lg" />
      </div>
    </div>
  )
}

export function NoteGridSkeleton({ count = 6 }) {
  return (
    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, index) => (
        <NoteCardSkeleton key={index} />
      ))}
    </div>
  )
}

/**
 * Responsive notes grid with built-in loading skeletons and empty fallback.
 * Errors are handled by the page so it can show a retry button.
 */
export default function NoteGrid({ notes, loading, emptyState, skeletonCount = 6, className = '', user, compact = false }) {
  if (loading) {
    return <NoteGridSkeleton count={skeletonCount} />
  }

  if (!notes || notes.length === 0) {
    return emptyState || null
  }

  return (
    <div className={`grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 ${className}`}>
      {notes.map((note, index) => (
        <NoteCard key={note.id} note={note} index={index} user={user} compact={compact} />
      ))}
    </div>
  )
}
