import { applicationDefault, cert, getApps, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore } from 'firebase-admin/firestore'

/**
 * Firebase Admin lets the backend verify ID tokens and (for moderation)
 * read/update Firestore and create notifications. Credentials come from
 * environment variables only and never reach the browser.
 */
let adminAuth = null
let adminDb = null
let initError = null

function loadCredential() {
  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim()
  if (rawJson) {
    const parsed = JSON.parse(rawJson)
    return cert({
      projectId: parsed.project_id,
      clientEmail: parsed.client_email,
      privateKey: parsed.private_key,
    })
  }

  const projectId = process.env.FIREBASE_PROJECT_ID?.trim()
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim()
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n').trim()

  if (projectId && clientEmail && privateKey) {
    return cert({ projectId, clientEmail, privateKey })
  }

  if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    return applicationDefault()
  }

  return null
}

try {
  const credential = loadCredential()
  if (credential) {
    const app = getApps().length ? getApps()[0] : initializeApp({ credential })
    adminAuth = getAuth(app)
    adminDb = getFirestore(app)
  }
} catch (error) {
  initError = error
  console.error('[firebase-admin] Failed to initialise:', error.message)
}

export const isAdminReady = () => Boolean(adminAuth && adminDb)
export const getAdminAuth = () => adminAuth
export const getAdminDb = () => adminDb
export const getAdminInitError = () => initError
