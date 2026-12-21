import { timingSafeEqual } from 'node:crypto'
import { getAdminDb, isAdminReady } from './firebaseAdmin.js'
import { verifyAccessToken, hashToken } from './tokens.js'

/**
 * JWT authentication: the browser sends `Authorization: Bearer <access token>`,
 * OR the access token is read from the HttpOnly studynest_access cookie.
 * The token is verified and the user document is loaded from Firestore, so
 * deleting or disabling an account invalidates its tokens immediately.
 */
export async function requireAuth(req, res, next) {
  if (!isAdminReady()) {
    return res.status(503).json({
      error: 'The server is missing its Firebase Admin credentials. Check server/.env.',
      code: 'SERVER_NOT_CONFIGURED',
    })
  }

  // Try Bearer token first (for legacy clients or explicit auth)
  const authHeader = req.headers.authorization || ''
  const [scheme, token] = authHeader.split(' ')
  if (scheme === 'Bearer' && token) {
    try {
      const payload = verifyAccessToken(token)
      const snapshot = await getAdminDb().collection('users').doc(payload.sub).get()
      if (!snapshot.exists || !snapshot.data().emailVerified) {
        return res.status(401).json({ error: 'Your session is invalid. Please sign in again.', code: 'INVALID_USER' })
      }
      req.user = { uid: payload.sub, ...snapshot.data() }
      return next()
    } catch (error) {
      // Token verification failed; fall through to cookie check below
    }
  }

  // Fall back to access token HttpOnly cookie (cookie-based auth)
  const cookies = String(req.headers.cookie || '').split(';')
  const cookieEntry = cookies.find((item) => item.trim().startsWith('studynest_access='))
  if (cookieEntry) {
    const cookieToken = decodeURIComponent(cookieEntry.trim().slice('studynest_access'.length + 1))
    try {
      const payload = verifyAccessToken(cookieToken)
      const snapshot = await getAdminDb().collection('users').doc(payload.sub).get()
      if (!snapshot.exists || !snapshot.data().emailVerified) {
        return res.status(401).json({ error: 'Your session is invalid. Please sign in again.', code: 'INVALID_USER' })
      }
      req.user = { uid: payload.sub, ...snapshot.data() }
      return next()
    } catch {
      return res.status(401).json({
        error: 'Your session has expired. Please sign in again.',
        code: 'INVALID_TOKEN',
      })
    }
  }

  return res.status(401).json({ error: 'You must be signed in to do that.', code: 'NO_TOKEN' })
}

export function optionalAuth(req, res, next) {
  if (!req.headers.authorization) return next()
  return requireAuth(req, res, next)
}

/** Protect admin-only actions with a secret header: x-admin-key: <ADMIN_API_KEY>. */
export function requireAdmin(req, res, next) {
  const expected = (process.env.ADMIN_API_KEY || '').trim()
  if (expected.length < 16) {
    return res.status(503).json({
      error: 'ADMIN_API_KEY is not configured on the server. Set a long random value in server/.env.',
    })
  }

  const provided = req.headers['x-admin-key']
  if (typeof provided !== 'string' || provided.length !== expected.length) {
    return res.status(401).json({ error: 'Invalid admin key.' })
  }

  const isMatch = timingSafeEqual(Buffer.from(provided), Buffer.from(expected))
  if (!isMatch) return res.status(401).json({ error: 'Invalid admin key.' })

  return next()
}

export default optionalAuth
