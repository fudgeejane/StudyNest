import { Router } from 'express'
import { FieldValue } from 'firebase-admin/firestore'
import { rateLimit } from 'express-rate-limit'
import { requireAdmin, requireAuth } from '../lib/auth.js'
import { getAdminDb, isAdminReady } from '../lib/firebaseAdmin.js'
import {
  ACCOUNT_UPDATE_TYPES,
  isMailReady,
  sendAccountUpdateEmail,
  sendNoteApprovedEmail,
  sendWelcomeEmail,
} from '../lib/mailer.js'

const router = Router()

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const NOTE_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/

/** Limit signed-in email triggers so nobody can spam inboxes. */
const emailLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many email requests. Please wait a few minutes and try again.' },
})

/** Returns true when SMTP is configured; otherwise responds with 503. */
function ensureMailReady(res) {
  if (isMailReady()) return true
  res.status(503).json({
    error: 'Email delivery is not configured on the server. Add SMTP settings to server/.env.',
  })
  return false
}

/* ─────────────────────────────── Welcome ─────────────────────────────── */
// POST /api/email/welcome  (signed-in user → their own email address)
router.post('/welcome', requireAuth, emailLimiter, async (req, res) => {
  if (!ensureMailReady(res)) return

  const to = req.user.email
  if (!EMAIL_PATTERN.test(to)) {
    return res.status(400).json({ error: 'Your account has no valid email address.' })
  }

  try {
    const name = req.user.displayName || 'there'
    await sendWelcomeEmail({ to, name })
    return res.json({ ok: true, message: 'Welcome email sent.' })
  } catch (error) {
    console.error('[email/welcome]', error.message)
    return res.status(502).json({ error: 'The welcome email could not be sent right now.' })
  }
})

/* ─────────────────────────── Account updates ─────────────────────────── */
// POST /api/email/account-update  { updateType: "profile-updated" | "password-reset" }
router.post('/account-update', requireAuth, emailLimiter, async (req, res) => {
  if (!ensureMailReady(res)) return

  const updateType = typeof req.body?.updateType === 'string' ? req.body.updateType : ''
  if (!ACCOUNT_UPDATE_TYPES.includes(updateType)) {
    return res.status(400).json({ error: 'Unknown account update type.' })
  }

  const to = req.user.email
  if (!EMAIL_PATTERN.test(to)) {
    return res.status(400).json({ error: 'Your account has no valid email address.' })
  }

  try {
    const name = req.user.displayName || 'there'
    await sendAccountUpdateEmail({ to, name, updateType })
    return res.json({ ok: true, message: 'Account update email sent.' })
  } catch (error) {
    console.error('[email/account-update]', error.message)
    return res.status(502).json({ error: 'The account update email could not be sent right now.' })
  }
})

/* ───────────────────── Note approved (admin / moderation) ───────────────────── */
// POST /api/email/note-approved   Header: x-admin-key: <ADMIN_API_KEY>   Body: { noteId }
// Marks a pending note as approved, adds an in-app notification, and emails the uploader.
router.post('/note-approved', requireAdmin, async (req, res) => {
  if (!ensureMailReady(res)) return
  if (!isAdminReady()) {
    return res.status(503).json({ error: 'Firebase Admin credentials are not configured on the server.' })
  }

  const noteId = typeof req.body?.noteId === 'string' ? req.body.noteId.trim() : ''
  if (!NOTE_ID_PATTERN.test(noteId)) {
    return res.status(400).json({ error: 'Provide a valid noteId.' })
  }

  try {
    const db = getAdminDb()
    const noteRef = db.collection('notes').doc(noteId)
    const snapshot = await noteRef.get()

    if (!snapshot.exists) {
      return res.status(404).json({ error: 'Note not found.' })
    }

    const note = snapshot.data()
    if (note.status === 'approved') {
      return res.status(409).json({ error: 'This note is already approved.' })
    }

    // 1. Approve the note.
    await noteRef.update({ status: 'approved', approvedAt: FieldValue.serverTimestamp() })

    // 2. Add an in-app notification for the uploader (best effort).
    try {
      await db.collection('notifications').add({
        userId: note.uploaderId,
        title: 'Your note was approved',
        message: `“${note.title}” passed review and is now live in the library.`,
        type: 'approval',
        isRead: false,
        createdAt: FieldValue.serverTimestamp(),
      })
    } catch (error) {
      console.warn('[email/note-approved] Could not create in-app notification:', error.message)
    }

    // 3. Email the uploader.
    let to = ''
    let name = note.uploaderName || 'there'
    try {
      const uploader = await getAdminDb().collection('users').doc(note.uploaderId).get()
      if (uploader.exists) {
        to = uploader.data().email || ''
        name = uploader.data().displayName || name
      }
    } catch (error) {
      console.warn('[email/note-approved] Could not read uploader:', error.message)
    }

    if (!EMAIL_PATTERN.test(to)) {
      return res.json({
        ok: true,
        approved: true,
        emailSent: false,
        message: 'Note approved, but the uploader has no email address to notify.',
      })
    }

    try {
      await sendNoteApprovedEmail({ to, name, noteTitle: note.title, noteId })
      return res.json({
        ok: true,
        approved: true,
        emailSent: true,
        message: 'Note approved and the uploader was notified by email.',
      })
    } catch (error) {
      console.error('[email/note-approved] Mail failed:', error.message)
      return res.status(502).json({
        ok: false,
        approved: true,
        emailSent: false,
        error: 'Note was approved, but the notification email could not be sent.',
      })
    }
  } catch (error) {
    console.error('[email/note-approved]', error.message)
    return res.status(500).json({ error: 'Could not approve the note. Please try again.' })
  }
})

export default router
