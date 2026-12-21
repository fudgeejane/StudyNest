import { Router } from 'express'
import { Readable } from 'node:stream'
import { FieldValue } from 'firebase-admin/firestore'
import optionalAuth, { requireAuth } from '../lib/auth.js'
import {
  createAssetFetchUrl,
  destroyCloudinaryFile,
  parseCloudinaryFileUrl,
} from '../lib/cloudinary.js'
import { getAdminDb, isAdminReady } from '../lib/firebaseAdmin.js'
import { createNotificationDoc } from '../lib/users.js'
import { NOTE_ID_PATTERN, validateNoteFields, validateNoteMetadata } from '../lib/validation.js'
import { PdfReader } from 'pdfreader'

const router = Router()

/**
 * Determine the format parameter to pass to createAssetFetchUrl based on
 * the delivery type and whether the extension is already part of the public ID.
 * For raw assets, the extension is part of the public ID so we return undefined
 * (no format passed). For other types, we return the extension if available.
 */
function formatForType(type, extension) {
  // For raw assets, the extension is already in the public ID — don't add format.
  if (type === 'raw') return undefined
  // For authenticated/private delivery, pass the format so Cloudinary knows
  // how to convert/optimize the file. For upload type, the extension in the
  // public ID already identifies the file, so we only add format when helpful.
  if (type === 'upload' && extension) return extension
  // For authenticated/private, always pass the format if we have one.
  return extension
}

function iso(value) {
  if (!value) return null
  if (typeof value.toDate === 'function') return value.toDate().toISOString()
  if (value instanceof Date) return value.toISOString()
  return String(value)
}

function noteFromDoc(snapshot) {
  const data = snapshot.data()
  return {
    id: snapshot.id,
    ...data,
    viewCount: Number.isSafeInteger(data.viewCount) && data.viewCount >= 0 ? data.viewCount : 0,
    createdAt: iso(data.createdAt),
    updatedAt: iso(data.updatedAt) || undefined,
  }
}

function ensureReady(res) {
  if (isAdminReady()) return false
  res.status(503).json({
    error: 'The server is missing its Firebase Admin credentials. Check server/.env.',
    code: 'SERVER_NOT_CONFIGURED',
  })
  return true
}

function limitFromQuery(value) {
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed > 0 ? Math.min(Math.floor(parsed), 100) : 100
}

function commentForUser(snapshot, uid) {
  const data = snapshot.data()
  const likes = Array.isArray(data.likes) ? data.likes : []
  return {
    id: snapshot.id,
    uid: data.uid,
    displayName: data.displayName || 'Student',
    photoURL: data.photoURL || '',
    text: data.text || '',
    parentId: data.parentId || '',
    deleted: data.deleted === true,
    likeCount: likes.length,
    likedByMe: Boolean(uid && likes.includes(uid)),
    createdAt: iso(data.createdAt),
    updatedAt: iso(data.updatedAt) || undefined,
  }
}

async function getCommentableNote(noteId) {
  const snapshot = await getAdminDb().collection('notes').doc(noteId).get()
  const status = snapshot.exists ? snapshot.data().status : ''
  if (!snapshot.exists || (status && status !== 'approved')) return null
  return snapshot
}

const FILE_CONTENT_TYPES = {
  pdf: 'application/pdf',
  txt: 'text/plain; charset=utf-8',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
}

function fileExtension(...values) {
  for (const value of values) {
    const match = String(value || '').match(/\.([a-z0-9]{1,8})$/i)
    if (match) return match[1].toLowerCase()
  }
  return ''
}

function contentDisposition(fileName, download) {
  const name = String(fileName || 'note').replace(/[\r\n]/g, ' ').trim() || 'note'
  const ascii = name.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_')
  return `${download ? 'attachment' : 'inline'}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`
}

/** Stored public ID plus the delivery type Cloudinary used for it. */
function resolveStoredAsset(note) {
  const parsed = parseCloudinaryFileUrl(note.fileURL)
  const publicId = String(note.storagePath || parsed?.publicId || '').trim()
  if (!publicId) return null
  return {
    publicId,
    resourceType: parsed?.resourceType || 'raw',
    type: parsed?.type || 'upload',
    version: parsed?.version || '',
  }
}

/** Try Cloudinary delivery types until one of them returns the stored file. */
async function fetchStoredAsset(note) {
  const asset = resolveStoredAsset(note)
  if (!asset) return { asset: null, upstream: null, extension: fileExtension(note.fileName) }

  const extension = fileExtension(note.fileName, asset.publicId)
  const publicIds = [asset.publicId]
  const lastSegment = asset.publicId.split('/').pop() || ''
  if (extension && !lastSegment.toLowerCase().endsWith(`.${extension}`)) {
    publicIds.push(`${asset.publicId}.${extension}`)
  }

  const typesToTry = new Set()
  typesToTry.add(asset.type)
  typesToTry.add(asset.type === 'upload' ? 'authenticated' : 'upload')
  typesToTry.add('raw')

  const attempts = []
  for (const publicId of publicIds) {
    for (const type of typesToTry) {
      const attemptFormat = formatForType(type, extension)
      attempts.push({ ...asset, publicId, type, format: attemptFormat })
      if (type !== 'raw' && extension && !attemptFormat) {
        attempts.push({ ...asset, publicId, type, format: extension })
      }
    }
  }

  let upstream = null
  for (const attempt of attempts) {
    try {
      const response = await fetch(createAssetFetchUrl(attempt), {
        signal: AbortSignal.timeout(30000),
      })
      if (response.ok || response.status === 206) {
        return { asset, upstream: response, extension }
      }
      await response.body?.cancel().catch(() => {})
      upstream = response
    } catch (error) {
      console.warn('[notes/file] Could not reach Cloudinary:', error.message)
    }
  }

  return { asset, upstream, extension }
}

router.post('/:id/view', requireAuth, async (req, res) => {
  if (!NOTE_ID_PATTERN.test(req.params.id)) return res.status(400).json({ error: 'Invalid note ID.' })

  const db = getAdminDb()
  const noteRef = db.collection('notes').doc(req.params.id)
  const viewerRef = noteRef.collection('views').doc(req.user.uid)
  try {
    const result = await db.runTransaction(async (transaction) => {
      const [noteSnapshot, viewerSnapshot] = await Promise.all([
        transaction.get(noteRef),
        transaction.get(viewerRef),
      ])
      const noteData = noteSnapshot.exists ? noteSnapshot.data() : null
      if (!noteData || (noteData.status && noteData.status !== 'approved')) {
        return { notFound: true }
      }

      const currentCount = Number.isSafeInteger(noteData.viewCount) && noteData.viewCount >= 0
        ? noteData.viewCount
        : 0
      if (viewerSnapshot.exists) return { viewCount: currentCount, counted: false }

      transaction.create(viewerRef, { viewedAt: FieldValue.serverTimestamp() })
      transaction.update(noteRef, { viewCount: currentCount + 1 })
      return { viewCount: currentCount + 1, counted: true }
    })

    if (result.notFound) return res.status(404).json({ error: 'Note not found.' })
    return res.json(result)
  } catch (error) {
    console.error('[notes/view]', error.message)
    return res.status(500).json({ error: 'Could not record this note view.' })
  }
})

/* ───────────────────────── Browse (public) ───────────────────────── */
router.get('/', async (req, res) => {
  if (ensureReady(res)) return
  try {
    const snapshot = await getAdminDb()
      .collection('notes')
      .orderBy('createdAt', 'desc')
      .limit(limitFromQuery(req.query.limit))
      .get()
    return res.json({ notes: snapshot.docs.map(noteFromDoc) })
  } catch (error) {
    console.error('[notes/list]', error.message)
    return res.status(500).json({ error: 'Could not load notes right now.' })
  }
})

router.get('/count', async (_req, res) => {
  if (ensureReady(res)) return
  try {
    const snapshot = await getAdminDb().collection('notes').limit(500).get()
    return res.json({ count: snapshot.size })
  } catch (error) {
    console.error('[notes/count]', error.message)
    return res.status(500).json({ error: 'Could not count notes right now.' })
  }
})

router.get('/mine', requireAuth, async (req, res) => {
  try {
    const snapshot = await getAdminDb()
      .collection('notes')
      .where('uploaderId', '==', req.user.uid)
      .get()
    const notes = snapshot.docs.map(noteFromDoc).sort((a, b) => {
      const at = a.createdAt ? new Date(a.createdAt).getTime() : 0
      const bt = b.createdAt ? new Date(b.createdAt).getTime() : 0
      return bt - at
    })
    return res.json({ notes })
  } catch (error) {
    console.error('[notes/mine]', error.message)
    return res.status(500).json({ error: 'Could not load your notes right now.' })
  }
})

/* ───────────────────── Notes by uploader (public) ───────────────────── */
router.get('/uploader/:uid', async (req, res) => {
  if (ensureReady(res)) return
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(req.params.uid)) {
    return res.status(400).json({ error: 'Invalid user ID.' })
  }
  try {
    const snapshot = await getAdminDb()
      .collection('notes')
      .where('uploaderId', '==', req.params.uid)
      .limit(limitFromQuery(req.query.limit))
      .get()
    // Only approved notes are visible to the public.
    const notes = snapshot.docs
      .map(noteFromDoc)
      .filter((note) => !note.status || note.status === 'approved')
      .sort((a, b) => {
        const at = a.createdAt ? new Date(a.createdAt).getTime() : 0
        const bt = b.createdAt ? new Date(b.createdAt).getTime() : 0
        return bt - at
      })
    return res.json({ notes })
  } catch (error) {
    console.error('[notes/uploader]', error.message)
    return res.status(500).json({ error: 'Could not load this user’s notes right now.' })
  }
})

/* ───────────────────────── Comments ───────────────────────── */
router.get('/:id/comments', optionalAuth, async (req, res) => {
  if (ensureReady(res)) return
  if (!NOTE_ID_PATTERN.test(req.params.id)) return res.status(400).json({ error: 'Invalid note ID.' })
  try {
    const note = await getCommentableNote(req.params.id)
    if (!note) return res.status(404).json({ error: 'Note not found.' })
    const snapshot = await getAdminDb()
      .collection('notes')
      .doc(req.params.id)
      .collection('comments')
      .orderBy('createdAt', 'asc')
      .limit(100)
      .get()
    return res.json({ comments: snapshot.docs.map((comment) => commentForUser(comment, req.user?.uid || '')) })
  } catch (error) {
    console.error('[notes/comments/list]', error.message)
    return res.status(500).json({ error: 'Could not load comments right now.' })
  }
})

router.post('/:id/comments', requireAuth, async (req, res) => {
  if (!NOTE_ID_PATTERN.test(req.params.id)) return res.status(400).json({ error: 'Invalid note ID.' })
  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : ''
  const parentId = typeof req.body?.parentId === 'string' ? req.body.parentId.trim() : ''
  if (!text || text.length > 1000) {
    return res.status(400).json({ error: 'Comment must be between 1 and 1000 characters.' })
  }
  if (parentId && !NOTE_ID_PATTERN.test(parentId)) {
    return res.status(400).json({ error: 'Invalid parent comment ID.' })
  }
  try {
    const note = await getCommentableNote(req.params.id)
    if (!note) return res.status(404).json({ error: 'Note not found.' })
    const commentsRef = getAdminDb()
      .collection('notes')
      .doc(req.params.id)
      .collection('comments')
    if (parentId) {
      const parent = await commentsRef.doc(parentId).get()
      if (!parent.exists || parent.data().deleted === true) {
        return res.status(404).json({ error: 'Parent comment not found.' })
      }
    }
    const commentRef = await commentsRef.add({
      uid: req.user.uid,
      displayName: req.user.displayName || 'Student',
      photoURL: req.user.photoURL || '',
      text,
      parentId,
      likes: [],
      deleted: false,
      createdAt: FieldValue.serverTimestamp(),
    })
    const snapshot = await commentRef.get()
    return res.status(201).json({ comment: commentForUser(snapshot, req.user.uid) })
  } catch (error) {
    console.error('[notes/comments/create]', error.message)
    return res.status(500).json({ error: 'Could not post your comment.' })
  }
})

router.patch('/:id/comments/:commentId', requireAuth, async (req, res) => {
  if (!NOTE_ID_PATTERN.test(req.params.id) || !NOTE_ID_PATTERN.test(req.params.commentId)) {
    return res.status(400).json({ error: 'Invalid note or comment ID.' })
  }
  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : ''
  if (!text || text.length > 1000) {
    return res.status(400).json({ error: 'Comment must be between 1 and 1000 characters.' })
  }
  try {
    const note = await getCommentableNote(req.params.id)
    if (!note) return res.status(404).json({ error: 'Note not found.' })
    const ref = getAdminDb()
      .collection('notes')
      .doc(req.params.id)
      .collection('comments')
      .doc(req.params.commentId)
    const snapshot = await ref.get()
    if (!snapshot.exists || snapshot.data().deleted === true) {
      return res.status(404).json({ error: 'Comment not found.' })
    }
    if (snapshot.data().uid !== req.user.uid) {
      return res.status(403).json({ error: 'You can only edit your own comments.' })
    }
    await ref.update({ text, updatedAt: FieldValue.serverTimestamp() })
    return res.json({ comment: commentForUser(await ref.get(), req.user.uid) })
  } catch (error) {
    console.error('[notes/comments/update]', error.message)
    return res.status(500).json({ error: 'Could not update this comment.' })
  }
})

router.delete('/:id/comments/:commentId', requireAuth, async (req, res) => {
  if (!NOTE_ID_PATTERN.test(req.params.id) || !NOTE_ID_PATTERN.test(req.params.commentId)) {
    return res.status(400).json({ error: 'Invalid note or comment ID.' })
  }
  try {
    const note = await getCommentableNote(req.params.id)
    if (!note) return res.status(404).json({ error: 'Note not found.' })
    const ref = getAdminDb()
      .collection('notes')
      .doc(req.params.id)
      .collection('comments')
      .doc(req.params.commentId)
    const snapshot = await ref.get()
    if (!snapshot.exists || snapshot.data().deleted === true) {
      return res.status(404).json({ error: 'Comment not found.' })
    }
    if (snapshot.data().uid !== req.user.uid && note.data().uploaderId !== req.user.uid) {
      return res.status(403).json({ error: 'You can only delete your own comments.' })
    }
    await ref.update({
      text: '',
      deleted: true,
      likes: [],
      updatedAt: FieldValue.serverTimestamp(),
    })
    return res.json({ comment: commentForUser(await ref.get(), req.user.uid) })
  } catch (error) {
    console.error('[notes/comments/delete]', error.message)
    return res.status(500).json({ error: 'Could not delete this comment.' })
  }
})

router.put('/:id/comments/:commentId/like', requireAuth, async (req, res) => {
  if (!NOTE_ID_PATTERN.test(req.params.id) || !NOTE_ID_PATTERN.test(req.params.commentId)) {
    return res.status(400).json({ error: 'Invalid note or comment ID.' })
  }
  if (typeof req.body?.liked !== 'boolean') {
    return res.status(400).json({ error: 'Like state must be true or false.' })
  }
  try {
    const note = await getCommentableNote(req.params.id)
    if (!note) return res.status(404).json({ error: 'Note not found.' })
    const ref = getAdminDb()
      .collection('notes')
      .doc(req.params.id)
      .collection('comments')
      .doc(req.params.commentId)
    const snapshot = await ref.get()
    if (!snapshot.exists || snapshot.data().deleted === true) {
      return res.status(404).json({ error: 'Comment not found.' })
    }
    await ref.update({
      likes: req.body.liked ? FieldValue.arrayUnion(req.user.uid) : FieldValue.arrayRemove(req.user.uid),
    })
    return res.json({ comment: commentForUser(await ref.get(), req.user.uid) })
  } catch (error) {
    console.error('[notes/comments/like]', error.message)
    return res.status(500).json({ error: 'Could not update the comment like.' })
  }
})

/* ───────────────────────── Download counter (public) ───────────────────────── */
router.post('/:id/download', async (req, res) => {
  if (ensureReady(res)) return
  if (!NOTE_ID_PATTERN.test(req.params.id)) return res.status(400).json({ error: 'Invalid note ID.' })
  try {
    await getAdminDb()
      .collection('notes')
      .doc(req.params.id)
      .update({ downloads: FieldValue.increment(1) })
    return res.json({ ok: true })
  } catch (error) {
    // A failed counter update should never stop a student from downloading.
    console.warn('[notes/download]', error.message)
    return res.json({ ok: true, counted: false })
  }
})

/* ───────────────────── Stream a note file (proxy) ───────────────────── */
// GET /api/notes/:id/file[?download=1]
// Streams the stored Cloudinary asset through the API, so the browser never
// needs a Cloudinary signature and authenticated assets keep working.
router.get('/:id/file', optionalAuth, async (req, res) => {
  // DEBUG: confirm the handler is hit and what the note contains.
  console.log('[notes/file] handler hit', { noteId: req.params.id, hasAuth: Boolean(req.headers.authorization) })
  if (ensureReady(res)) return
  if (!NOTE_ID_PATTERN.test(req.params.id)) return res.status(400).json({ error: 'Invalid note ID.' })

  try {
    const snapshot = await getAdminDb().collection('notes').doc(req.params.id).get()
    if (!snapshot.exists) return res.status(404).json({ error: 'Note not found.' })
    const note = snapshot.data()
    const isOwner = Boolean(req.user?.uid && note.uploaderId === req.user.uid)
    if (note.status && note.status !== 'approved' && !isOwner) {
      return res.status(404).json({ error: 'Note not found.' })
    }

    const { asset, upstream, extension } = await fetchStoredAsset(note)
    if (!asset) {
      if (/^https?:\/\//i.test(note.fileURL || '')) return res.redirect(note.fileURL)
      return res.status(404).json({ error: 'This note has no stored file.' })
    }

    if (!upstream || !(upstream.ok || upstream.status === 206)) {
      const status = upstream?.status || 502

      // Cloudinary could not serve the stored asset, but the note still has a
      // direct delivery URL. Let the browser load the file directly from
      // Cloudinary instead of surfacing a 404/502.
      if (status === 404 && /^https?:\/\//i.test(note.fileURL || '')) {
        return res.redirect(note.fileURL)
      }

      console.warn('[notes/file] Cloudinary refused the file', {
        noteId: req.params.id,
        publicId: asset.publicId,
        resourceType: asset.resourceType,
        type: asset.type,
        status,
      })
      const message =
        status === 401 || status === 403
          ? 'Cloudinary denied access to this file. Check the Cloudinary API key/secret, the file’s access type, and Settings → Security → “PDF and ZIP files delivery”.'
          : status === 404
            ? 'Cloudinary could not find this file. Its public ID or delivery type is wrong.'
            : 'Could not load this file from storage right now.'
      return res
        .status(status === 401 || status === 403 ? 401 : status === 404 ? 404 : 502)
        .json({ error: message })
    }

    const contentType =
      FILE_CONTENT_TYPES[extension] ||
      upstream.headers.get('content-type') ||
      'application/octet-stream'
    const fileName =
      note.fileName || asset.publicId.split('/').pop() || `note${extension ? `.${extension}` : ''}`
    const download = req.query.download === '1'

    res.status(upstream.status === 206 ? 206 : 200)
    res.setHeader('Content-Type', contentType)
    res.setHeader('Content-Disposition', contentDisposition(fileName, download))
    res.setHeader('Cache-Control', 'private, max-age=300')
    for (const header of ['content-length', 'content-range', 'etag', 'last-modified']) {
      const value = upstream.headers.get(header)
      if (value) res.setHeader(header, value)
    }

    if (!upstream.body) return res.end()
    Readable.fromWeb(upstream.body)
      .on('error', (error) => {
        console.error('[notes/file] Stream failed:', error.message)
        res.destroy(error)
      })
      .pipe(res)
  } catch (error) {
    console.error('[notes/file]', error.message)
    if (res.headersSent) return res.destroy(error)
    return res.status(502).json({ error: 'Could not load this file right now.' })
  }
})

function extractPdfText(arrayBuffer) {
  return new Promise((resolve, reject) => {
    const chunks = []
    new PdfReader().parseBuffer(Buffer.from(arrayBuffer), (err, item) => {
      if (err) return reject(err)
      if (!item) return resolve(chunks.join(' ').replace(/\s+/g, ' ').trim())
      if (item.text) chunks.push(item.text)
    })
  })
}

/* ───────────────────── Extract PDF text ───────────────────── */
// GET /api/notes/:id/pdf-text
// Optional helper. The in-app viewer uses react-pdf and does not call this.
router.get('/:id/pdf-text', optionalAuth, async (req, res) => {
  if (ensureReady(res)) return
  if (!NOTE_ID_PATTERN.test(req.params.id)) return res.status(400).json({ error: 'Invalid note ID.' })

  try {
    const snapshot = await getAdminDb().collection('notes').doc(req.params.id).get()
    if (!snapshot.exists) return res.status(404).json({ error: 'Note not found.' })
    const note = snapshot.data()
    const isOwner = Boolean(req.user?.uid && note.uploaderId === req.user.uid)
    if (note.status && note.status !== 'approved' && !isOwner) {
      return res.status(404).json({ error: 'Note not found.' })
    }

    const { asset, upstream } = await fetchStoredAsset(note)
    const source = upstream?.ok
      ? upstream
      : /^https?:\/\//i.test(note.fileURL || '')
        ? await fetch(note.fileURL)
        : null
    if (!asset && !source) return res.status(404).json({ error: 'This note has no stored file.' })
    if (!source?.ok) return res.status(source?.status || 404).json({ error: 'Failed to fetch PDF.' })

    const arrayBuffer = await source.arrayBuffer()
    const text = await extractPdfText(arrayBuffer)
    return res.json({ text })
  } catch (error) {
    console.error('[pdf/extract]', error.message)
    if (res.headersSent) return res.destroy(error)
    return res.status(500).json({ error: 'Could not extract PDF text.' })
  }
})

/* ───────────────────────── Single note (public) ───────────────────────── */
router.get('/:id', async (req, res) => {
  if (ensureReady(res)) return
  if (!NOTE_ID_PATTERN.test(req.params.id)) return res.status(400).json({ error: 'Invalid note ID.' })
  try {
    const snapshot = await getAdminDb().collection('notes').doc(req.params.id).get()
    if (!snapshot.exists) return res.json({ note: null })
    return res.json({ note: noteFromDoc(snapshot) })
  } catch (error) {
    console.error('[notes/get]', error.message)
    return res.status(500).json({ error: 'Could not load this note right now.' })
  }
})

/* ───────────────────────── Create (signed in) ───────────────────────── */
router.post('/', requireAuth, async (req, res) => {
  const validationError = validateNoteFields(req.body || {}, req.user.uid)
  if (validationError) return res.status(400).json({ error: validationError, code: 'INVALID_NOTE' })

  try {
    const docRef = await getAdminDb().collection('notes').add({
      title: req.body.title.trim(),
      description: req.body.description.trim(),
      subject: req.body.subject,
      category: req.body.category,
      fileURL: req.body.fileURL,
      fileName: req.body.fileName,
      fileSize: req.body.fileSize,
      fileType: req.body.fileType,
      storagePath: req.body.storagePath,
      uploaderId: req.user.uid,
      uploaderName: req.user.displayName || 'Student',
      uploaderPhotoURL: req.user.photoURL || '',
      downloads: 0,
      viewCount: 0,
      status: req.body.status,
      createdAt: FieldValue.serverTimestamp(),
    })

    const pending = req.body.status === 'pending'
    try {
      await createNotificationDoc(req.user.uid, {
        title: pending ? 'Note submitted for review' : 'Note published',
        message: `“${req.body.title.trim()}” ${
          pending ? 'is waiting for review. We’ll email you once it’s approved.' : 'is now live on StudyNest.'
        }`,
        type: 'upload',
      })
    } catch (error) {
      console.warn('[notes/create] Upload notification failed:', error.message)
    }

    return res.status(201).json({ ok: true, id: docRef.id })
  } catch (error) {
    console.error('[notes/create]', error.message)
    return res.status(500).json({ error: 'Could not save your note. Please try again.' })
  }
})

/* ───────────────────────── Edit metadata (owner only) ───────────────────────── */
router.patch('/:id', requireAuth, async (req, res) => {
  if (!NOTE_ID_PATTERN.test(req.params.id)) return res.status(400).json({ error: 'Invalid note ID.' })
  const validationError = validateNoteMetadata(req.body || {})
  if (validationError) return res.status(400).json({ error: validationError, code: 'INVALID_NOTE' })

  try {
    const ref = getAdminDb().collection('notes').doc(req.params.id)
    const snapshot = await ref.get()
    if (!snapshot.exists) return res.status(404).json({ error: 'Note not found.' })
    if (snapshot.data().uploaderId !== req.user.uid) {
      return res.status(403).json({ error: 'You can only edit your own notes.' })
    }

    await ref.update({
      title: req.body.title.trim(),
      description: req.body.description.trim(),
      subject: req.body.subject,
      category: req.body.category,
      updatedAt: FieldValue.serverTimestamp(),
    })
    return res.json({ ok: true })
  } catch (error) {
    console.error('[notes/update]', error.message)
    return res.status(500).json({ error: 'Could not update this note.' })
  }
})

/* ───────────────────────── Delete (owner only) ───────────────────────── */
router.delete('/:id', requireAuth, async (req, res) => {
  if (!NOTE_ID_PATTERN.test(req.params.id)) return res.status(400).json({ error: 'Invalid note ID.' })

  try {
    const ref = getAdminDb().collection('notes').doc(req.params.id)
    const snapshot = await ref.get()
    if (!snapshot.exists) return res.status(404).json({ error: 'Note not found.' })
    const note = snapshot.data()
    if (note.uploaderId !== req.user.uid) {
      return res.status(403).json({ error: 'You can only delete your own notes.' })
    }

    // Remove the Cloudinary asset first; a storage failure must not block the note deletion.
    if (note.storagePath) {
      try {
        await destroyCloudinaryFile(note.storagePath)
      } catch (error) {
        console.warn('[notes/delete] Could not delete Cloudinary file:', error.message)
      }
    }
    await ref.delete()
    return res.json({ ok: true })
  } catch (error) {
    console.error('[notes/delete]', error.message)
    return res.status(500).json({ error: 'Could not delete this note.' })
  }
})

export default router
