import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Heart, Loader2, MessageCircle, MoreHorizontal, Pencil, Send, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/context/AuthContext'
import {
  createNoteComment,
  deleteNoteComment,
  fetchNoteComments,
  setNoteCommentLike,
  updateNoteComment,
} from '@/services/notes'
import { formatRelativeTime, getErrorMessage } from '@/lib/utils'
import UserAvatar from '@/components/common/UserAvatar'
import ConfirmDialog from '@/components/common/ConfirmDialog'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Textarea } from '@/components/ui/textarea'
import { Skeleton } from '@/components/ui/skeleton'

const COMMENT_MAX_LENGTH = 1000

function CommentItem({ comment, replies, noteId, user, isNoteOwner, onCreated, onUpdated }) {
  const [editing, setEditing] = useState(false)
  const [replying, setReplying] = useState(false)
  const [editText, setEditText] = useState(comment.text)
  const [replyText, setReplyText] = useState('')
  const [busy, setBusy] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const canEdit = user?.uid === comment.uid && !comment.deleted
  const canDelete = (canEdit || isNoteOwner) && !comment.deleted

  const handleEdit = async (event) => {
    event.preventDefault()
    const text = editText.trim()
    if (!text || busy) return
    setBusy(true)
    try {
      onUpdated(await updateNoteComment(noteId, comment.id, text))
      setEditing(false)
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not update your comment.'))
    } finally {
      setBusy(false)
    }
  }

  const handleReply = async (event) => {
    event.preventDefault()
    const text = replyText.trim()
    if (!text || busy) return
    setBusy(true)
    try {
      onCreated(await createNoteComment(noteId, text, comment.id))
      setReplyText('')
      setReplying(false)
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not post your reply.'))
    } finally {
      setBusy(false)
    }
  }

  const handleLike = async () => {
    if (!user || busy || comment.deleted) return
    setBusy(true)
    try {
      onUpdated(await setNoteCommentLike(noteId, comment.id, !comment.likedByMe))
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not update your like.'))
    } finally {
      setBusy(false)
    }
  }

  const handleDelete = async () => {
    setBusy(true)
    try {
      onUpdated(await deleteNoteComment(noteId, comment.id))
      setDeleteOpen(false)
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not delete this comment.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <li className="min-w-0">
      <div className="flex gap-3">
        <UserAvatar
          name={comment.displayName}
          src={comment.photoURL}
          className="h-9 w-9 shrink-0 text-xs"
        />
        <div className="min-w-0 flex-1 rounded-lg bg-muted/50 px-3.5 py-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <p className="text-sm font-medium text-foreground">{comment.displayName}</p>
            <time className="text-xs text-muted-foreground" dateTime={comment.createdAt || undefined}>
              {formatRelativeTime(comment.createdAt)}
            </time>
          </div>

          {editing ? (
            <form onSubmit={handleEdit} className="mt-2">
              <Textarea
                aria-label="Edit comment"
                value={editText}
                maxLength={COMMENT_MAX_LENGTH}
                rows={3}
                onChange={(event) => setEditText(event.target.value)}
              />
              <div className="mt-2 flex justify-end gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(false)} disabled={busy}>
                  <X />
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={busy || !editText.trim()}>
                  {busy ? <Loader2 className="animate-spin" /> : <Send />}
                  Save
                </Button>
              </div>
            </form>
          ) : (
            <p className="mt-1 whitespace-pre-line break-words text-sm leading-relaxed text-foreground/90">
              {comment.deleted ? 'This comment was deleted.' : comment.text}
              {comment.updatedAt && !comment.deleted ? (
                <span className="ml-1 text-xs text-muted-foreground">(edited)</span>
              ) : null}
            </p>
          )}

          {!editing ? (
            <div className="mt-2 flex flex-wrap items-center gap-x-1 gap-y-1">
              {comment.deleted ? null : user ? (
                <>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className={comment.likedByMe ? 'text-rose-600 hover:text-rose-700' : ''}
                    aria-pressed={Boolean(comment.likedByMe)}
                    onClick={handleLike}
                    disabled={busy}
                  >
                    <Heart className={comment.likedByMe ? 'fill-current' : ''} />
                    Like{comment.likeCount ? ` · ${comment.likeCount}` : ''}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setReplying((current) => !current)}
                    disabled={busy}
                  >
                    <MessageCircle />
                    Reply
                  </Button>
                  {(canEdit || canDelete) && user ? (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button type="button" variant="ghost" size="sm" aria-label="More options" disabled={busy}>
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start">
                        {canEdit ? (
                          <DropdownMenuItem onClick={() => setEditing(true)} disabled={busy}>
                            <Pencil className="h-4 w-4" /> Edit
                          </DropdownMenuItem>
                        ) : null}
                        {canDelete ? (
                          <DropdownMenuItem
                            onClick={() => setDeleteOpen(true)}
                            disabled={busy}
                            className="text-destructive"
                          >
                            <Trash2 className="h-4 w-4" /> Delete
                          </DropdownMenuItem>
                        ) : null}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  ) : null}
                </>
              ) : (
                <Link
                  to="/login"
                  className="inline-flex h-9 items-center rounded-lg px-3 text-[13px] font-medium text-muted-foreground hover:text-foreground"
                >
                  Sign in to like or reply
                </Link>
              )}
            </div>
          ) : null}

          {replying && user ? (
            <form onSubmit={handleReply} className="mt-3">
              <Textarea
                aria-label={`Reply to ${comment.displayName}`}
                placeholder="Write a reply…"
                value={replyText}
                maxLength={COMMENT_MAX_LENGTH}
                rows={2}
                onChange={(event) => setReplyText(event.target.value)}
              />
              <div className="mt-2 flex justify-end gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setReplying(false)} disabled={busy}>
                  <X />
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={busy || !replyText.trim()}>
                  {busy ? <Loader2 className="animate-spin" /> : <Send />}
                  Reply
                </Button>
              </div>
            </form>
          ) : null}
        </div>
      </div>

      {replies.length ? (
        <ul className="ml-5 mt-3 space-y-3 border-l border-border pl-4 sm:ml-6">
          {replies.map((reply) => (
            <CommentItem
              key={reply.id}
              comment={reply}
              replies={reply.children}
              noteId={noteId}
              user={user}
              isNoteOwner={isNoteOwner}
              onCreated={onCreated}
              onUpdated={onUpdated}
            />
          ))}
        </ul>
      ) : null}

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete this comment?"
        description="The comment will be removed while keeping its replies in the conversation."
        confirmLabel="Delete comment"
        onConfirm={handleDelete}
        loading={busy}
        destructive
      />
    </li>
  )
}

function buildCommentTree(comments) {
  const byId = new Map(comments.map((comment) => [comment.id, { ...comment, children: [] }]))
  const roots = []

  for (const comment of comments) {
    const current = byId.get(comment.id)
    const parent = byId.get(comment.parentId)
    if (parent) parent.children.push(current)
    else roots.push(current)
  }

  return roots
}

export default function NoteComments({ noteId, noteUploaderId }) {
  const { user } = useAuth()
  const [comments, setComments] = useState([])
  const [text, setText] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const loadComments = async () => {
    setLoading(true)
    setError('')
    try {
      setComments(await fetchNoteComments(noteId))
    } catch (loadError) {
      setError(getErrorMessage(loadError, 'Could not load comments.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadComments()
  }, [noteId])

  const updateComment = (updated) => {
    setComments((current) => current.map((comment) => comment.id === updated.id ? updated : comment))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const commentText = text.trim()
    if (!commentText || submitting) return

    setSubmitting(true)
    try {
      const comment = await createNoteComment(noteId, commentText)
      setComments((current) => [...current, comment])
      setText('')
    } catch (submitError) {
      toast.error(getErrorMessage(submitError, 'Could not post your comment.'))
    } finally {
      setSubmitting(false)
    }
  }

  const commentTree = buildCommentTree(comments)

  return (
    <section className="mt-7 border-t pt-6" aria-labelledby="comments-heading">
      <div className="flex items-center gap-2">
        <MessageCircle className="h-4 w-4 text-muted-foreground" />
        <h2 id="comments-heading" className="font-display text-sm font-medium text-muted-foreground">
          Comments
        </h2>
        {!loading && !error ? (
          <span className="text-xs text-muted-foreground">({comments.length})</span>
        ) : null}
      </div>

      {user ? (
        <form onSubmit={handleSubmit} className="mt-4">
          <Textarea
            aria-label="Write a comment"
            placeholder="Share a question or helpful thought…"
            value={text}
            maxLength={COMMENT_MAX_LENGTH}
            rows={3}
            onChange={(event) => setText(event.target.value)}
          />
          <div className="mt-2 flex items-center justify-between gap-3">
            <span className="text-xs text-muted-foreground">
              {text.length}/{COMMENT_MAX_LENGTH}
            </span>
            <Button type="submit" size="sm" disabled={submitting || !text.trim()}>
              {submitting ? <Loader2 className="animate-spin" /> : <Send />}
              {submitting ? 'Posting…' : 'Post comment'}
            </Button>
          </div>
        </form>
      ) : (
        <p className="mt-4 text-sm text-muted-foreground">
          <Link to="/login" className="font-medium text-foreground underline-offset-4 hover:underline">
            Sign in
          </Link>{' '}
          to join the conversation.
        </p>
      )}

      {loading ? (
        <div role="status" aria-busy="true" className="mt-5 space-y-4">
          <span className="sr-only">Loading comments…</span>
          {[0, 1].map((index) => (
            <div key={index} aria-hidden="true" className="flex gap-3">
              <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-2/3" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="mt-5 flex flex-wrap items-center gap-3 text-sm text-destructive">
          <p role="alert">{error}</p>
          <Button type="button" variant="ghost" size="sm" onClick={loadComments}>
            Try again
          </Button>
        </div>
      ) : comments.length ? (
        <ul className="mt-5 space-y-4">
          {commentTree.map((comment) => (
            <CommentItem
              key={comment.id}
              comment={comment}
              replies={comment.children}
              noteId={noteId}
              user={user}
              isNoteOwner={user?.uid === noteUploaderId}
              onCreated={(created) => setComments((current) => [...current, created])}
              onUpdated={updateComment}
            />
          ))}
        </ul>
      ) : (
        <p className="mt-5 text-sm text-muted-foreground">No comments yet. Start the conversation.</p>
      )}
    </section>
  )
}
