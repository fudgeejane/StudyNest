import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  ArrowDownToLine,
  Clock3,
  Download,
  Eye,
  MoreHorizontal,
  Pencil,
  Trash2,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import UserAvatar from '@/components/common/UserAvatar'
import FileTypeIcon from './FileTypeIcon'
import { incrementDownloadCount } from '@/services/notes'
import { formatCount, formatRelativeTime, getDownloadUrl } from '@/lib/utils'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import EditNoteDialog from './EditNoteDialog'
import ConfirmDialog from '@/components/common/ConfirmDialog'
import { deleteNote } from '@/services/notes'
import { toast } from 'sonner'
import { useState } from 'react'
import { getErrorMessage } from '@/lib/utils'

/** Handles the actual file download and bumps the note's download counter. */
export function downloadNoteFile(note) {
  if (!note?.fileURL) return
  incrementDownloadCount(note.id)
}

/** Download anchor used on cards and the note details page. */
export function DownloadButton({ note, variant = 'soft', size, className, withLabel = false }) {
  const resolvedSize = size || (withLabel ? 'default' : 'icon-sm')
  return (
    <Button asChild variant={variant} size={resolvedSize} className={className}>
      <a
        href={getDownloadUrl(note.fileURL)}
        download={note.fileName || `${note.title}.pdf`}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => downloadNoteFile(note)}
        aria-label={withLabel ? undefined : `Download ${note.title}`}
        title="Download"
      >
        {withLabel ? <ArrowDownToLine /> : <Download />}
        {withLabel ? 'Download' : null}
      </a>
    </Button>
  )
}

export default function NoteCard({ note, index = 0, user, compact = false }) {
  const navigate = useNavigate()
  const isOwner = Boolean(user && note.uploaderId === user.uid)

  const [editingNote, setEditingNote] = useState(null)
  const [deletingNote, setDeletingNote] = useState(null)
  const [deleteLoading, setDeleteLoading] = useState(false)

  const handleEdit = () => {
    setEditingNote(note)
  }

  const handleDelete = () => {
    setDeletingNote(note)
  }

  const handleSaved = (id, values) => {
    setEditingNote(null)
    navigate(`/notes/${id}`)
  }

  const handleDeleteConfirm = async () => {
    if (!deletingNote) return
    setDeleteLoading(true)
    try {
      await deleteNote(deletingNote)
      toast.success('Note deleted successfully.')
      setDeletingNote(null)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not delete the note. Please try again.'))
    } finally {
      setDeleteLoading(false)
    }
  }

  return (
    <>
      {compact ? (
        <motion.article
          layout
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, delay: Math.min(index * 0.035, 0.25), ease: 'easeOut' }}
          className="group relative flex min-h-[104px] items-center gap-4 rounded-lg border bg-card p-4 text-card-foreground transition-colors hover:border-primary/50"
        >
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <p className="text-[11px] font-medium text-primary-ink">{note.subject}</p>
              <Badge variant="outline" className="h-5 max-w-[7rem] truncate px-2 text-[10px]">
                {note.category}
              </Badge>
            </div>
            <h3 className="mt-1 font-display text-[15px] font-bold leading-snug text-foreground">
              <Link
                to={`/notes/${note.id}`}
                className="line-clamp-2 rounded-sm transition-colors after:absolute after:inset-0 after:content-[''] group-hover:text-primary-ink"
              >
                {note.title}
              </Link>
            </h3>
            {note.description ? (
              <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                {note.description}
              </p>
            ) : null}
            <div className="mt-2 flex flex-wrap items-center gap-x-2 text-[10px] text-muted-foreground sm:text-[11px]">
              <span>{formatCount(note.downloads)} download{note.downloads === 1 ? '' : 's'}</span>
              <span>{formatCount(note.viewCount || 0)} view{note.viewCount === 1 ? '' : 's'}</span>
              <span>{formatRelativeTime(note.createdAt)}</span>
            </div>
          </div>
          <DownloadButton
            note={note}
            variant="outline"
            size="icon-sm"
            className="relative z-10 shrink-0"
          />
        </motion.article>
      ) : (
      <>
      <motion.article
      layout
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, delay: Math.min(index * 0.035, 0.25), ease: 'easeOut' }}
      className="group relative flex h-full flex-col rounded-lg border bg-card p-5 text-card-foreground transition-colors duration-200 hover:border-primary/50"
    >
      <div className="flex items-start justify-between gap-3">
        
        <div className="flex flex-col items-end gap-1.5">
          <Badge variant="outline" className="max-w-[10rem] truncate">
            {note.category}
          </Badge>
        </div>
      </div>

      <div className="mt-4 flex-1">
        <p className="text-xs font-medium text-primary-ink">{note.subject}</p>
        <h3 className="mt-1 font-display text-base font-semibold leading-snug text-foreground">
          <Link
            to={`/notes/${note.id}`}
            className="line-clamp-2 rounded-sm transition-colors after:absolute after:inset-0 after:content-[''] group-hover:text-primary-ink focus-visible:outline-none"
          >
            {note.title}
          </Link>
        </h3>
        <p className="mt-2 line-clamp-2 min-h-12 text-sm leading-relaxed text-muted-foreground">
          {note.description}
        </p>
      </div>

      <div   className="mt-4 flex items-center gap-3 text-muted-foreground">
        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
          <Download className="h-3 w-3" />
          {formatCount(note.downloads)} download{note.downloads === 1 ? '' : 's'}
        </span>
        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
          <Eye className="h-3 w-3" />
          {formatCount(note.viewCount || 0)} view{note.viewCount === 1 ? '' : 's'}
        </span>
      </div>

      <div className="relative z-10 mt-5 flex items-center justify-between gap-3 border-t pt-4">
        <div className="flex min-w-0 items-center gap-2.5">
          {isOwner ? (
            <div className="flex min-w-0 items-center gap-2.5">
              <UserAvatar
                name={note.uploaderName}
                src={note.uploaderPhotoURL}
                className="h-8 w-8 text-xs"
              />
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-foreground">{note.uploaderName}</p>
                <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
                  <Clock3 className="h-3 w-3" />
                  {formatRelativeTime(note.createdAt)}
                </p>
              </div>
            </div>
          ) : (
            <Link
              to={`/profile/${note.uploaderId}`}
              className="flex min-w-0 items-center gap-2.5 text-muted-foreground hover:text-foreground transition-colors"
            >
              <UserAvatar
                name={note.uploaderName}
                src={note.uploaderPhotoURL}
                className="h-8 w-8 text-xs"
              />
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-foreground">{note.uploaderName}</p>
                <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
                  <Clock3 className="h-3 w-3" />
                  {formatRelativeTime(note.createdAt)}
                </p>
              </div>
            </Link>
          )}
        </div>
        <DownloadButton note={note} />
      </div>
    </motion.article>
      {isOwner && (
        <>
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
                ? `“${deletingNote.title}” and its file will be permanently removed from StudyNest. This can't be undone.`
                : ''
            }
            confirmLabel="Delete note"
            onConfirm={handleDeleteConfirm}
            loading={deleteLoading}
            destructive
          />
        </>
      )}
      </>
      )}
    </>
  )
}
