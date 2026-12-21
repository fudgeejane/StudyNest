import { FieldValue } from 'firebase-admin/firestore'
import { getAdminDb } from './firebaseAdmin.js'

function timestampToIso(value) {
  if (!value) return null
  if (typeof value.toDate === 'function') return value.toDate().toISOString()
  if (value instanceof Date) return value.toISOString()
  return String(value)
}

/** Strip secrets (password hash, verification/reset codes, refresh token) before sending a user to the browser. */
export function publicUser(data, uid) {
  return {
    uid: uid,
    displayName: data.displayName || 'Student',
    email: data.email || '',
    photoURL: data.photoURL || '',
    bio: data.bio || '',
    schoolLevel: data.schoolLevel || '',
    school: data.school || '',
    socials: data.socials || {},
    emailVerified: Boolean(data.emailVerified),
    createdAt: timestampToIso(data.createdAt),
  }
}

export function publicProfile(data, uid) {
  const user = publicUser(data, uid)
  const socials = data.socials && typeof data.socials === 'object' ? data.socials : {}
  return {
    uid: user.uid,
    displayName: user.displayName,
    photoURL: user.photoURL,
    bio: user.bio,
    schoolLevel: user.schoolLevel,
    school: user.school,
    socials: {
      instagram: typeof socials.instagram === 'string' ? socials.instagram : '',
      facebook: typeof socials.facebook === 'string' ? socials.facebook : '',
      linkedin: typeof socials.linkedin === 'string' ? socials.linkedin : '',
    },
  }
}

export async function findUserByEmail(email) {
  const snapshot = await getAdminDb()
    .collection('users')
    .where('email', '==', String(email).trim().toLowerCase())
    .limit(1)
    .get()
  if (snapshot.empty) return null
  return { uid: snapshot.docs[0].id, data: snapshot.docs[0].data() }
}

export async function getUserById(uid) {
  const snapshot = await getAdminDb().collection('users').doc(uid).get()
  return snapshot.exists ? { uid: snapshot.id, data: snapshot.data() } : null
}

/** Create an in-app notification (best-effort — callers may catch failures). */
export async function createNotificationDoc(userId, { title, message, type = 'info' }) {
  if (!userId) return null
  const ref = await getAdminDb().collection('notifications').add({
    userId,
    title,
    message,
    type,
    isRead: false,
    createdAt: FieldValue.serverTimestamp(),
  })
  return ref.id
}
