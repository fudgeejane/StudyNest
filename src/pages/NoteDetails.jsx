import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  CalendarDays,
  Clock3,
  Download,
  Eye,
  ExternalLink,
  FileQuestion,
  HardDrive,
  MoreHorizontal,
  Pencil,
  ShieldCheck,
  Trash2,
  UserRound,
} from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/context/AuthContext'
import { fetchNoteById, fetchNotes, deleteNote, recordNoteView } from '@/services/notes'
import { fetchPublicProfile } from '@/services/api'
import { getErrorMessage, formatBytes, formatCount, formatDate, formatRelativeTime, getFileExtension } from '@/lib/utils'
import PageTransition from '@/components/common/PageTransition'
import EmptyState from '@/components/common/EmptyState'
import ErrorState from '@/components/common/ErrorState'
import BackendSetupNotice from '@/components/common/BackendSetupNotice'
import ConfirmDialog from '@/components/common/ConfirmDialog'
import UserAvatar from '@/components/common/UserAvatar'
import FileTypeIcon from '@/components/notes/FileTypeIcon'
import NoteGrid, { NoteGridSkeleton } from '@/components/notes/NoteGrid'
import EditNoteDialog from '@/components/notes/EditNoteDialog'
import NoteComments from '@/components/notes/NoteComments'
import { DownloadButton } from '@/components/notes/NoteCard'
import Seo, { absoluteSiteUrl } from '@/components/common/Seo'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

const LazyFileViewer = lazy(() => import('@/components/notes/FileViewer'))

function InfoRow({ label, children }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border/60 py-2.5 text-sm last:border-0 last:pb-0">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words text-right font-medium text-foreground">{children}</dd>
    </div>
  )
}

function NoteDetailsSkeleton() {
  return (
    <div role="status" aria-busy="true" className="container max-w-7xl py-8 sm:py-12">
      <span className="sr-only">Loading note…</span>
      <Skeleton aria-hidden="true" className="h-5 w-36" />
      <div aria-hidden="true" className="mt-5 space-y-3">
        <Skeleton className="h-9 w-2/3 max-w-xl" />
        <Skeleton className="h-4 w-full max-w-2xl" />
      </div>
      <div aria-hidden="true" className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-9 w-28" />
          </div>
          <div className="rounded-lg border bg-card p-5 sm:p-8">
            <Skeleton className="h-[420px] w-full rounded-md" />
          </div>
          <div className="space-y-4 border-t pt-6">
            <Skeleton className="h-5 w-28" />
            {[0, 1].map((index) => (
              <div key={index} className="flex gap-3">
                <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-1/3" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-2/3" />
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="space-y-5">
          <div className="space-y-4 rounded-lg border bg-card p-5">
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-4/5" />
            {[0, 1, 2, 3].map((index) => (
              <Skeleton key={index} className="h-8 w-full" />
            ))}
          </div>
          <div className="space-y-3 rounded-lg border bg-card p-5">
            <Skeleton className="h-5 w-1/2" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        </div>
      </div>
      <div aria-hidden="true" className="mt-10 space-y-5">
        <Skeleton className="h-6 w-40" />
        <NoteGridSkeleton count={3} />
      </div>
    </div>
  )
}

export default function NoteDetails() {
  const { noteId } = useParams()
  const navigate = useNavigate()
  const { user, authReady } = useAuth()

  const [note, setNote] = useState(null)
  const [related, setRelated] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notFound, setNotFound] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(true)
  const [uploaderProfile, setUploaderProfile] = useState(null)
  const [profileError, setProfileError] = useState('')

  const loadNote = useCallback(async () => {
    setLoading(true)
    setError('')
    setNotFound(false)

    try {
      // Load the note and the other notes in parallel (the latter powers "You might also like").
      const [noteData, allNotes] = await Promise.all([
        fetchNoteById(noteId),
        fetchNotes().catch(() => []),
      ])

      if (!noteData) {
        setNote(null)
        setNotFound(true)
        return
      }

      const isOwner = user?.uid === noteData.uploaderId
      const isHidden = noteData.status && noteData.status !== 'approved'

      // Notes waiting for moderation stay private to their uploader.
      if (isHidden && !isOwner) {
        setNote(null)
        setNotFound(true)
        return
      }

      setNote(noteData)

      const publicNotes = allNotes.filter(
        (item) => item.id !== noteData.id && (!item.status || item.status === 'approved'),
      )
      setRelated(
        publicNotes
          .filter((item) => item.subject === noteData.subject || item.category === noteData.category)
          .slice(0, 3),
      )
    } catch (err) {
      setError(getErrorMessage(err, 'We couldn’t load this note. Please try again.'))
    } finally {
      setLoading(false)
    }
  }, [noteId, user?.uid])

  useEffect(() => {
    if (authReady) loadNote()
    else setLoading(false)
  }, [authReady, loadNote])

  useEffect(() => {
    if (!note?.uploaderId) return
    let active = true
    setUploaderProfile(null)
    setProfileError('')
    fetchPublicProfile(note.uploaderId)
      .then((profile) => {
        if (active) setUploaderProfile(profile)
      })
      .catch((profileLoadError) => {
        if (active) setProfileError(getErrorMessage(profileLoadError, 'Could not load profile details.'))
      })
    return () => {
      active = false
    }
  }, [note?.uploaderId])

  useEffect(() => {
    if (!user?.uid || !note?.id || (note.status && note.status !== 'approved')) return
    let active = true
    recordNoteView(note.id)
      .then(({ viewCount }) => {
        if (active && typeof viewCount === 'number') {
          setNote((current) => current?.id === note.id ? { ...current, viewCount } : current)
        }
      })
      .catch((viewError) => {
        if (active) console.error('[notes/view] Could not record note view:', viewError)
      })
    return () => {
      active = false
    }
  }, [note?.id, note?.status, user?.uid])

  const handleDelete = async () => {
    if (!note) return
    setDeleting(true)
    try {
      await deleteNote(note)
      toast.success('Note deleted successfully.')
      setDeleteOpen(false)
      navigate('/dashboard', { replace: true })
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not delete the note. Please try again.'))
    } finally {
      setDeleting(false)
    }
  }

  const handleSaved = (_id, values) => {
    setNote((current) =>
      current
        ? {
            ...current,
            ...values,
            title: values.title.trim(),
            description: values.description.trim(),
          }
        : current,
    )
  }

  if (!authReady) {
    return (
      <PageTransition>
        <div className="container py-16">
          <BackendSetupNotice />
        </div>
      </PageTransition>
    )
  }

  if (loading) {
    return (
      <PageTransition>
        <NoteDetailsSkeleton />
      </PageTransition>
    )
  }

  if (error) {
    return (
      <PageTransition>
        <div className="container max-w-3xl py-12 min-h-[100vh]">
          <ErrorState title="Couldn’t load this note" message={error} onRetry={loadNote} />
        </div>
      </PageTransition>
    )
  }

  if (notFound || !note) {
    return (
      <PageTransition>
        <div className="container max-w-2xl py-12 sm:py-16">
          <EmptyState
            icon={FileQuestion}
            title="Note not found"
            description="This note may have been deleted by its uploader, or the link might be incorrect."
            action={
              <Button asChild>
                <Link to="/home">Browse other notes</Link>
              </Button>
            }
          />
        </div>
      </PageTransition>
    )
  }

  const isOwner = user?.uid === note.uploaderId
  const isPending = note.status && note.status !== 'approved'
  const extension = note.extension || getFileExtension(note.fileName) || note.fileType
  const uploadDate = formatDate(note.createdAt)
  const noteDescription =
    note.description?.trim() ||
    `${note.category} for ${note.subject} shared on StudyNest. Download and study this student note.`
  const noteJsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Article',
        headline: note.title,
        description: noteDescription,
        datePublished: note.createdAt?.toDate?.()?.toISOString?.() || undefined,
        author: {
          '@type': 'Person',
          name: uploaderProfile?.displayName || note.uploaderName,
        },
        mainEntityOfPage: absoluteSiteUrl(`/notes/${note.id}`),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: absoluteSiteUrl('/') },
          { '@type': 'ListItem', position: 2, name: 'Browse notes', item: absoluteSiteUrl('/home') },
          { '@type': 'ListItem', position: 3, name: note.title, item: absoluteSiteUrl(`/notes/${note.id}`) },
        ],
      },
    ],
  }

  return (
    <>
      <Seo
        title={note.title}
        description={noteDescription}
        canonical={`/notes/${note.id}`}
        noindex={Boolean(isPending)}
        type="article"
        jsonLd={noteJsonLd}
      />
      <PageTransition>
      <div className="container max-w-7xl py-8 sm:py-12 min-h-[100vh]">
        <nav aria-label="Breadcrumb">
          <ol className="flex items-center gap-2 text-sm text-muted-foreground">
            <li><Link to="/" className="hover:text-foreground">Home</Link></li>
            <li aria-hidden="true">/</li>
            <li><Link to="/home" className="hover:text-foreground">Notes</Link></li>
            <li aria-hidden="true">/</li>
            <li className="truncate text-foreground" aria-current="page">{note.title}</li>
          </ol>
        </nav>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_330px] lg:items-start">
          {/* ─────────────── Main note card ─────────────── */}
          <article className="rounded-lg border bg-card p-5 sm:p-8">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge>{note.category}</Badge>
                  <Badge variant="secondary">{note.subject}</Badge>
                  {isPending ? (
                    <Badge variant="warning">
                      <Clock3 />
                      Pending review
                    </Badge>
                  ) : null}
                </div>
                <h1 className="mt-3 break-words font-display text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">
                  {note.title}
                </h1>
                <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays className="h-4 w-4" />
                    {uploadDate}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Download className="h-4 w-4" />
                    {formatCount(note.downloads)} download{note.downloads === 1 ? '' : 's'}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Eye className="h-4 w-4" />
                    {formatCount(note.viewCount || 0)} view{note.viewCount === 1 ? '' : 's'}
                  </span>
                  {note.fileSize ? (
                    <span className="inline-flex items-center gap-1.5">
                      <HardDrive className="h-4 w-4" />
                      {formatBytes(note.fileSize)}
                    </span>
                  ) : null}
                </div>
              </div>
            </div>

            {isPending && isOwner ? (
              <div className="mt-6 flex gap-3 border-l-2 border-foreground/30 py-1 pl-4 text-sm text-foreground">
                <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                <p className="leading-relaxed">
                  <strong className="font-semibold">Waiting for review.</strong> Only you can see
                  this note right now. It will appear in the library once a moderator approves it —
                  we’ll email you when that happens.
                </p>
              </div>
            ) : null}

            <div className="mt-7 border-t pt-6">
              <h2 className="font-display text-sm font-medium text-muted-foreground">
                About this note
              </h2>
              <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-foreground/90">
                {note.description}
              </p>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-2.5">
              <DownloadButton note={note} withLabel size="lg" variant="default" className="min-w-[150px]" />
              

              {isOwner ? (
                <>
                  <span aria-hidden="true" className="mx-1 hidden h-6 w-px bg-border sm:block" />
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button type="button" variant="outline" size="icon" aria-label="Note actions">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => setEditOpen(true)}>
                        <Pencil />
                        Edit note
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onSelect={() => setDeleteOpen(true)}
                        className="text-destructive focus:bg-destructive/10 focus:text-destructive [&_svg]:text-destructive"
                      >
                        <Trash2 />
                        Delete note
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </>
              ) : null}
            </div>

            {isOwner ? (
              <p className="mt-4 text-xs text-muted-foreground">
                You uploaded this note — you’re the only one who can edit or delete it.
              </p>
            ) : null}

            <section className="mt-7 border-t pt-5" aria-label="File preview">
             
              {previewOpen ? (
                <Suspense fallback={<div className="min-h-[220px]" role="status">Loading file preview…</div>}>
                  <LazyFileViewer note={note} />
                </Suspense>
              ) : null}
            </section>

            {!isPending ? <NoteComments noteId={note.id} noteUploaderId={note.uploaderId} /> : null}
          </article>

          {/* ─────────────── Sidebar ─────────────── */}
          <aside className="space-y-4 lg:sticky lg:top-24">
            <div className="rounded-lg border bg-card p-5">
              <h2 className="font-display text-sm font-medium text-muted-foreground">
                Shared by
              </h2>
              <Link
                to={`/profile/${note.uploaderId}`}
                className="mt-4 flex items-center gap-3 rounded-md outline-none transition-opacity hover:opacity-80 focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={`View ${uploaderProfile?.displayName || note.uploaderName}'s profile`}
              >
                <UserAvatar
                  name={uploaderProfile?.displayName || note.uploaderName}
                  src={uploaderProfile?.photoURL || note.uploaderPhotoURL}
                  className="h-12 w-12 text-base"
                />
                <div className="min-w-0">
                  <p className="truncate font-display text-base font-semibold text-foreground">
                    {uploaderProfile?.displayName || note.uploaderName}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <UserRound className="h-3.5 w-3.5" />
                    {uploaderProfile?.schoolLevel || 'Student contributor'}
                  </p>
                </div>
              </Link>
              {profileError ? (
                <p className="mt-3 text-xs text-muted-foreground">{profileError}</p>
              ) : null}
              {uploaderProfile?.bio ? (
                <p className="mt-4 text-sm leading-relaxed text-foreground/90">{uploaderProfile.bio}</p>
              ) : null}
              {uploaderProfile?.school ? (
                <p className="mt-2 text-xs text-muted-foreground">{uploaderProfile.school}</p>
              ) : null}
              {uploaderProfile?.socials ? (
                <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1">
                  {Object.entries(uploaderProfile.socials)
                    .filter(([, url]) => typeof url === 'string' && /^https?:\/\/\S+$/i.test(url))
                    .map(([platform, url]) => (
                      <a
                        key={platform}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-medium capitalize text-primary underline-offset-4 hover:underline"
                      >
                        {platform}
                      </a>
                    ))}
                </div>
              ) : null}
              {!isOwner ? (
                <Button asChild variant="outline" size="sm" className="mt-4 w-full">
                  <Link to={`/profile/${note.uploaderId}`}>
                    View profile
                    <ExternalLink />
                  </Link>
                </Button>
              ) : null}
              <p className="mt-4 border-t pt-3 text-xs leading-relaxed text-muted-foreground">
                Uploaded {formatRelativeTime(note.createdAt)} · {uploadDate}
              </p>
            </div>

            <div className="rounded-lg border bg-card p-5">
              <h2 className="font-display text-sm font-medium text-muted-foreground">
                File details
              </h2>
              <dl className="mt-3">
                <InfoRow label="File name">{note.fileName}</InfoRow>
                <InfoRow label="Format">{String(extension || 'Document').toUpperCase()}</InfoRow>
                {note.fileSize ? <InfoRow label="Size">{formatBytes(note.fileSize)}</InfoRow> : null}
                <InfoRow label="Uploaded">{uploadDate}</InfoRow>
                <InfoRow label="Downloads">{formatCount(note.downloads)}</InfoRow>
                <InfoRow label="Views">{formatCount(note.viewCount || 0)}</InfoRow>
              </dl>
            </div>

            <div className="flex gap-3 border-t px-1 pt-4 text-xs leading-relaxed text-muted-foreground">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary-ink" strokeWidth={1.75} />
              <p>
                Only the original uploader can edit or delete this note. If you find it useful, thank
                the author — and remember to credit them when you share it with classmates.
              </p>
            </div>
          </aside>
        </div>

        {/* ─────────────── Related notes ─────────────── */}
        {related.length > 0 ? (
          <section className="mt-14" aria-labelledby="related-heading">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <h2 id="related-heading" className="font-display text-xl font-semibold sm:text-2xl">
                You might also like
              </h2>
              <Button asChild variant="ghost" size="sm">
                <Link to={`/home?subject=${encodeURIComponent(note.subject)}`}>
                  More in {note.subject}
                </Link>
              </Button>
            </div>
            <NoteGrid notes={related} />
          </section>
        ) : null}

        {isOwner ? (
          <>
            <EditNoteDialog
              note={note}
              open={editOpen}
              onOpenChange={setEditOpen}
              onSaved={handleSaved}
            />
            <ConfirmDialog
              open={deleteOpen}
              onOpenChange={setDeleteOpen}
              title="Delete this note?"
              description={`“${note.title}” and its file will be permanently removed from StudyNest. This can’t be undone.`}
              confirmLabel="Delete note"
              onConfirm={handleDelete}
              loading={deleting}
              destructive
            />
          </>
        ) : null}
      </div>
      </PageTransition>
    </>
  )
}
