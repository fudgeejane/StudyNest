import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowUpRight,
  BadgeCheck,
  BookOpen,
  Clock3,
  Download,
  Eye,
  FileText,
  FolderOpen,
  Pencil,
  Trash2,
  UploadCloud,
  UserRound,
} from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/context/AuthContext'
import { deleteNote, fetchNotesByUploader } from '@/services/notes'
import {
  cn,
  formatCount,
  formatDate,
  formatRelativeTime,
  getErrorMessage,
} from '@/lib/utils'
import PageTransition from '@/components/common/PageTransition'
import EmptyState from '@/components/common/EmptyState'
import ErrorState from '@/components/common/ErrorState'
import ConfirmDialog from '@/components/common/ConfirmDialog'
import UserAvatar from '@/components/common/UserAvatar'
import EditNoteDialog from '@/components/notes/EditNoteDialog'
import FileTypeIcon from '@/components/notes/FileTypeIcon'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'

function StatCard({ icon: Icon, label, value, hint, loading }) {
  return (
    <div className="rounded-lg border bg-card p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{label}</p>
        <Icon className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.75} />
      </div>
      {loading ? (
        <Skeleton className="mt-3 h-8 w-16" />
      ) : (
        <p className="mt-3 font-display text-2xl font-semibold tracking-tight text-foreground">{value}</p>
      )}
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
    </div>
  )
}

function DashboardNoteRow({ note, onEdit, onDelete }) {
  const isPending = note.status && note.status !== 'approved'

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -16 }}
      transition={{ duration: 0.2 }}
      className="flex flex-col gap-4 rounded-lg border bg-background p-4 sm:flex-row sm:items-center"
    >
      <Link
        to={`/notes/${note.id}`}
        className="group flex min-w-0 flex-1 items-start gap-3.5 rounded-lg"
      >
        <FileTypeIcon fileName={note.fileName} extension={note.extension} />
        <div className="min-w-0">
          <p className="truncate font-semibold text-foreground transition-colors group-hover:text-primary-ink">
            {note.title}
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
            <span>{note.subject}</span>
            <span aria-hidden="true">·</span>
            <span>{note.category}</span>
            <span aria-hidden="true">·</span>
            <span title={formatDate(note.createdAt)}>{formatRelativeTime(note.createdAt)}</span>
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Download className="h-3.5 w-3.5" />
              {formatCount(note.downloads)} download{note.downloads === 1 ? '' : 's'}
            </span>
            {isPending ? (
              <Badge variant="warning">
                <Clock3 />
                Pending review
              </Badge>
            ) : (
              <Badge variant="success">
                <BadgeCheck />
                Live
              </Badge>
            )}
          </div>
        </div>
      </Link>

      <div className="flex items-center gap-1 self-end sm:self-center">
        <Button asChild variant="ghost" size="icon-sm" title="View note">
          <Link to={`/notes/${note.id}`} aria-label={`View ${note.title}`}>
            <Eye />
          </Link>
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          title="Edit note details"
          onClick={() => onEdit(note)}
          aria-label={`Edit ${note.title}`}
        >
          <Pencil />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          title="Delete note"
          onClick={() => onDelete(note)}
          aria-label={`Delete ${note.title}`}
          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
        >
          <Trash2 />
        </Button>
      </div>
    </motion.li>
  )
}

export default function Dashboard() {
  const { user, displayName, photoURL, bio, profile } = useAuth()
  const uid = user?.uid

  const [notes, setNotes] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editingNote, setEditingNote] = useState(null)
  const [deletingNote, setDeletingNote] = useState(null)
  const [deleteLoading, setDeleteLoading] = useState(false)

  const loadNotes = useCallback(async () => {
    if (!uid) return
    setLoading(true)
    setError('')
    try {
      setNotes(await fetchNotesByUploader(uid))
    } catch (err) {
      setError(getErrorMessage(err, 'We couldn’t load your notes. Please try again.'))
    } finally {
      setLoading(false)
    }
  }, [uid])

  useEffect(() => {
    loadNotes()
  }, [loadNotes])

  const stats = useMemo(() => {
    const totalNotes = notes.length
    const totalDownloads = notes.reduce((sum, note) => sum + (note.downloads || 0), 0)
    const subjects = new Set(notes.map((note) => note.subject).filter(Boolean)).size
    const average = totalNotes ? (totalDownloads / totalNotes).toFixed(1) : '0'
    return { totalNotes, totalDownloads, subjects, average }
  }, [notes])

  const handleSaved = (id, values) => {
    setNotes((current) =>
      current.map((note) =>
        note.id === id
          ? {
              ...note,
              ...values,
              title: values.title.trim(),
              description: values.description.trim(),
            }
          : note,
      ),
    )
  }

  const handleDelete = async () => {
    if (!deletingNote) return
    setDeleteLoading(true)
    try {
      await deleteNote(deletingNote)
      setNotes((current) => current.filter((note) => note.id !== deletingNote.id))
      toast.success('Note deleted successfully.')
      setDeletingNote(null)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not delete the note. Please try again.'))
    } finally {
      setDeleteLoading(false)
    }
  }

  const firstName = displayName?.split(' ')[0] || 'there'
  const memberSince = profile?.createdAt ? formatDate(profile.createdAt) : null

  return (
    <PageTransition>
      <div className="container max-w-7xl py-8 sm:py-12 min-h-[100vh]">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
              Welcome back, {firstName}
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground sm:text-base">
              See how your notes are doing, manage your uploads, and keep sharing what you know.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Button asChild size="lg">
              <Link to="/upload">
                <UploadCloud />
                Upload note
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/settings/account">
                <UserRound />
                Account settings
              </Link>
            </Button>
          </div>
        </div>

        {/* ─────────────── Stats ─────────────── */}
        <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            icon={FileText}
            label="Total notes"
            value={stats.totalNotes}
            hint="Notes you’ve shared"
            loading={loading}
          />
          <StatCard
            icon={Download}
            label="Total downloads"
            value={formatCount(stats.totalDownloads)}
            hint="Classmates helped so far"
            loading={loading}
          />
          <StatCard
            icon={BookOpen}
            label="Subjects covered"
            value={stats.subjects}
            hint="Different subjects in your library"
            loading={loading}
          />
          <StatCard
            icon={ArrowUpRight}
            label="Avg. downloads / note"
            value={stats.average}
            hint="How popular your notes are"
            loading={loading}
          />
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
          {/* ─────────────── Uploaded notes ─────────────── */}
          <section aria-labelledby="your-notes-heading" className="rounded-lg border bg-card">
            <div className="flex items-center justify-between gap-3 border-b p-5 sm:px-6">
              <div>
                <h2 id="your-notes-heading" className="font-display text-lg font-semibold">
                  Your uploaded notes
                </h2>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  View, edit, or remove anything you’ve shared.
                </p>
              </div>
              {!loading && !error && notes.length > 0 ? (
                <Badge variant="secondary" className="shrink-0">
                  {notes.length} {notes.length === 1 ? 'note' : 'notes'}
                </Badge>
              ) : null}
            </div>

            <div className="p-4 sm:p-5">
              {loading ? (
                <div className="space-y-3">
                  {[0, 1, 2].map((index) => (
                    <div key={index} className="flex items-center gap-3.5 rounded-lg border p-4">
                      <Skeleton className="h-12 w-12 rounded-lg" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-4 w-2/3" />
                        <Skeleton className="h-3 w-1/2" />
                        <Skeleton className="h-3 w-1/3" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : error ? (
                <ErrorState
                  title="Couldn’t load your notes"
                  message={error}
                  onRetry={loadNotes}
                  className="border-0 bg-transparent"
                />
              ) : notes.length === 0 ? (
                <EmptyState
                  icon={FolderOpen}
                  title="You haven’t uploaded any notes yet"
                  description="Share your first reviewer or lecture note. Once it’s uploaded, you’ll be able to manage it here."
                  action={
                    <Button asChild>
                      <Link to="/upload">
                        <UploadCloud />
                        Upload your first note
                      </Link>
                    </Button>
                  }
                />
              ) : (
                <ul className="space-y-3">
                  <AnimatePresence initial={false}>
                    {notes.map((note) => (
                      <DashboardNoteRow
                        key={note.id}
                        note={note}
                        onEdit={setEditingNote}
                        onDelete={setDeletingNote}
                      />
                    ))}
                  </AnimatePresence>
                </ul>
              )}
            </div>
          </section>

          {/* ─────────────── Profile summary ─────────────── */}
          <aside className="space-y-4 lg:sticky lg:top-24">
            <div className="rounded-lg border bg-card p-5 text-center">
              <UserAvatar
                name={displayName}
                src={photoURL}
                className="mx-auto h-20 w-20 text-2xl"
              />
              <p className="mt-3 font-display text-lg font-semibold text-foreground">{displayName}</p>
              <p className="mt-0.5 break-all text-xs text-muted-foreground">{user?.email}</p>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                {bio || 'No bio yet. Tell classmates a little about what you study.'}
              </p>
              {memberSince ? (
                <p className="mt-4 text-xs text-muted-foreground">Member since {memberSince}</p>
              ) : null}
              <Button asChild variant="outline" size="sm" className="mt-4 w-full">
                <Link to="/settings/account">
                  <UserRound />
                  Edit account
                </Link>
              </Button>
            </div>

            <div className="border-t px-1 pt-4 text-xs leading-relaxed text-muted-foreground">
              <p className="font-medium text-foreground">Did you know?</p>
              <p className="mt-1.5">
                Clear titles and helpful descriptions make your notes easier to find — notes with
                detailed descriptions get downloaded more often.
              </p>
            </div>
          </aside>
        </div>

        <EditNoteDialog
          note={editingNote}
          open={Boolean(editingNote)}
          onOpenChange={(open) => {
            if (!open) setEditingNote(null)
          }}
          onSaved={handleSaved}
        />

        <ConfirmDialog
          open={Boolean(deletingNote)}
          onOpenChange={(open) => {
            if (!open) setDeletingNote(null)
          }}
          title="Delete this note?"
          description={
            deletingNote
              ? `“${deletingNote.title}” and its file will be permanently removed from StudyNest. This can’t be undone.`
              : ''
          }
          confirmLabel="Delete note"
          onConfirm={handleDelete}
          loading={deleteLoading}
          destructive
        />
      </div>
    </PageTransition>
  )
}
