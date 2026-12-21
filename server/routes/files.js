import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { requireAuth } from '../lib/auth.js'
import {
  destroyCloudinaryFile,
  isCloudinaryReady,
} from '../lib/cloudinary.js'

const router = Router()

// notes/{uid}/{timestamp}-{slug}.{ext}
const PUBLIC_ID_PATTERN = /^notes\/[A-Za-z0-9_-]+\/[A-Za-z0-9][A-Za-z0-9._-]{0,200}$/

/** Limit signed-in delete requests so nobody can hammer the Cloudinary API. */
const deleteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many file requests. Please wait a few minutes and try again.' },
})

/* ─────────────────────── Delete a stored note file ─────────────────────── */
// POST /api/files/delete   Header: Authorization: Bearer <Firebase ID token>   Body: { publicId }
// Users may only delete files inside their own notes/{uid}/ folder.
router.post('/delete', requireAuth, deleteLimiter, async (req, res) => {
  if (!isCloudinaryReady()) {
    return res.status(503).json({
      error: 'Cloudinary is not configured on the server. Add Cloudinary settings to server/.env.',
    })
  }

  const publicId = typeof req.body?.publicId === 'string' ? req.body.publicId.trim() : ''
  if (!PUBLIC_ID_PATTERN.test(publicId)) {
    return res.status(400).json({ error: 'Provide a valid file publicId.' })
  }
  if (!publicId.startsWith(`notes/${req.user.uid}/`)) {
    return res.status(403).json({ error: 'You can only delete your own uploaded files.' })
  }

  try {
    const result = await destroyCloudinaryFile(publicId)
    return res.json({ ok: true, result })
  } catch (error) {
    console.error('[files/delete]', error.message)
    return res.status(502).json({ error: 'The file could not be deleted from storage right now.' })
  }
})

export default router
