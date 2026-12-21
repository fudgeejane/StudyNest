import { Router } from 'express'
import { FieldValue } from 'firebase-admin/firestore'
import { requireAuth } from '../lib/auth.js'
import { getAdminDb } from '../lib/firebaseAdmin.js'
import { sendAccountUpdateEmail } from '../lib/mailer.js'
import { createNotificationDoc, publicProfile, publicUser } from '../lib/users.js'
import { validateDisplayName } from '../lib/validation.js'

const router = Router()

router.get('/profiles/:uid', async (req, res) => {
  const uid = req.params.uid
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid)) return res.status(400).json({ error: 'Invalid user ID.' })
  try {
    const snapshot = await getAdminDb().collection('users').doc(uid).get()
    if (!snapshot.exists || !snapshot.data().emailVerified) {
      return res.status(404).json({ error: 'Profile not found.' })
    }
    return res.json({ profile: publicProfile(snapshot.data(), uid) })
  } catch (error) {
    console.error('[users/profile]', error.message)
    return res.status(500).json({ error: 'Could not load this profile.' })
  }
})

router.get('/me', requireAuth, (req, res) => {
  res.json({ ok: true, user: publicUser(req.user, req.user.uid) })
})

router.patch('/me', requireAuth, async (req, res) => {
  const displayName = typeof req.body?.displayName === 'string' ? req.body.displayName.trim() : ''
  const photoURL = typeof req.body?.photoURL === 'string' ? req.body.photoURL.trim() : ''
  const bio = typeof req.body?.bio === 'string' ? req.body.bio.trim() : ''
  const schoolLevel = typeof req.body?.schoolLevel === 'string' ? req.body.schoolLevel.trim() : ''
  const school = typeof req.body?.school === 'string' ? req.body.school.trim() : ''
  const socials = req.body?.socials && typeof req.body.socials === 'object' && !Array.isArray(req.body.socials)
    ? req.body.socials
    : {}
  const socialFields = ['instagram', 'facebook', 'linkedin']
  const normalizedSocials = Object.fromEntries(
    socialFields.map((field) => [field, typeof socials[field] === 'string' ? socials[field].trim() : '']),
  )

  if (!validateDisplayName(displayName)) return res.status(400).json({ error: 'Name must be 2–50 characters.' })
  if (photoURL.length > 500 || (photoURL && !/^https?:\/\//i.test(photoURL))) {
    return res.status(400).json({ error: 'Enter a valid image URL starting with http:// or https://.' })
  }
  if (bio.length > 200) return res.status(400).json({ error: 'Bio must be 200 characters or fewer.' })
  if (!['', 'High School', 'Senior High School', 'College'].includes(schoolLevel)) {
    return res.status(400).json({ error: 'Choose a valid school level.' })
  }
  if (school.length > 100) return res.status(400).json({ error: 'School name must be 100 characters or fewer.' })
  for (const [platform, url] of Object.entries(normalizedSocials)) {
    if (url.length > 300 || (url && !/^https?:\/\/\S+$/i.test(url))) {
      return res.status(400).json({ error: `Enter a valid ${platform} URL starting with http:// or https://.` })
    }
  }

  try {
    const ref = getAdminDb().collection('users').doc(req.user.uid)
    await ref.update({
      displayName,
      photoURL,
      bio,
      schoolLevel,
      school,
      socials: normalizedSocials,
      updatedAt: FieldValue.serverTimestamp(),
    })
    const updated = { ...req.user, displayName, photoURL, bio, schoolLevel, school, socials: normalizedSocials }

    try {
      await createNotificationDoc(req.user.uid, {
        title: 'Profile updated',
        message: 'Your profile information was changed successfully.',
        type: 'account',
      })
    } catch (error) {
      console.warn('[users/me] Notification failed:', error.message)
    }
    let emailSent = true
    try {
      await sendAccountUpdateEmail({ to: req.user.email, name: displayName, updateType: 'profile-updated' })
    } catch (error) {
      emailSent = false
      console.warn('[users/me] Account email failed:', error.message)
    }

    return res.json({ ok: true, user: publicUser(updated, req.user.uid), emailSent })
  } catch (error) {
    console.error('[users/me]', error.message)
    return res.status(500).json({ error: 'Could not update your profile.' })
  }
})

export default router
