import { Router } from 'express'
import { requireAuth } from '../lib/auth.js'
import { getAdminDb } from '../lib/firebaseAdmin.js'
import { createNotificationDoc } from '../lib/users.js'
import { NOTIFICATION_TYPES } from '../lib/validation.js'

const router = Router()

function iso(value) {
  if (!value) return null
  if (typeof value.toDate === 'function') return value.toDate().toISOString()
  if (value instanceof Date) return value.toISOString()
  return String(value)
}

function fromDoc(snapshot) {
  return {
    id: snapshot.id,
    ...snapshot.data(),
    createdAt: iso(snapshot.data().createdAt),
  }
}

router.get('/', requireAuth, async (req, res) => {
  try {
    const snapshot = await getAdminDb()
      .collection('notifications')
      .where('userId', '==', req.user.uid)
      .get()
    const items = snapshot.docs.map(fromDoc).sort((a, b) => {
      const at = a.createdAt ? new Date(a.createdAt).getTime() : 0
      const bt = b.createdAt ? new Date(b.createdAt).getTime() : 0
      return bt - at
    })
    return res.json({ notifications: items })
  } catch (error) {
    console.error('[notifications/list]', error.message)
    return res.status(500).json({ error: 'Could not load notifications right now.' })
  }
})

router.post('/', requireAuth, async (req, res) => {
  const title = typeof req.body?.title === 'string' ? req.body.title.trim() : ''
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : ''
  const type = NOTIFICATION_TYPES.includes(req.body?.type) ? req.body.type : 'info'
  if (!title || title.length > 120 || !message || message.length > 500) {
    return res.status(400).json({ error: 'Invalid notification.' })
  }
  try {
    const id = await createNotificationDoc(req.user.uid, { title, message, type })
    return res.status(201).json({ ok: true, id })
  } catch (error) {
    console.error('[notifications/create]', error.message)
    return res.status(500).json({ error: 'Could not create the notification.' })
  }
})

router.patch('/read-all', requireAuth, async (req, res) => {
  try {
    const snapshot = await getAdminDb()
      .collection('notifications')
      .where('userId', '==', req.user.uid)
      .where('isRead', '==', false)
      .get()
    if (!snapshot.empty) {
      const batch = getAdminDb().batch()
      snapshot.docs.forEach((doc) => batch.update(doc.ref, { isRead: true }))
      await batch.commit()
    }
    return res.json({ ok: true, updated: snapshot.size })
  } catch (error) {
    console.error('[notifications/read-all]', error.message)
    return res.status(500).json({ error: 'Could not update notifications.' })
  }
})

router.patch('/:id/read', requireAuth, async (req, res) => {
  const id = req.params.id
  if (typeof id !== 'string' || id.length > 64) return res.status(400).json({ error: 'Invalid notification ID.' })
  try {
    const ref = getAdminDb().collection('notifications').doc(id)
    const snapshot = await ref.get()
    if (!snapshot.exists || snapshot.data().userId !== req.user.uid) {
      return res.status(404).json({ error: 'Notification not found.' })
    }
    await ref.update({ isRead: true })
    return res.json({ ok: true })
  } catch (error) {
    console.error('[notifications/read]', error.message)
    return res.status(500).json({ error: 'Could not update the notification.' })
  }
})

router.delete('/:id', requireAuth, async (req, res) => {
  const id = req.params.id
  if (typeof id !== 'string' || id.length > 64) return res.status(400).json({ error: 'Invalid notification ID.' })
  try {
    const ref = getAdminDb().collection('notifications').doc(id)
    const snapshot = await ref.get()
    if (!snapshot.exists || snapshot.data().userId !== req.user.uid) {
      return res.status(404).json({ error: 'Notification not found.' })
    }
    await ref.delete()
    return res.json({ ok: true })
  } catch (error) {
    console.error('[notifications/delete]', error.message)
    return res.status(500).json({ error: 'Could not delete the notification.' })
  }
})

export default router
