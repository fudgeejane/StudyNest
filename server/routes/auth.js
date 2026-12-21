import { createHash, randomInt, randomUUID } from 'node:crypto'
import { Router } from 'express'
import { FieldValue } from 'firebase-admin/firestore'
import bcrypt from 'bcryptjs'
import { rateLimit } from 'express-rate-limit'
import { requireAuth } from '../lib/auth.js'
import { getAdminDb, isAdminReady } from '../lib/firebaseAdmin.js'
import {
  sendAccountUpdateEmail,
  sendPasswordResetCodeEmail,
  sendVerificationEmail,
  sendWelcomeEmail,
  isMailReady,
} from '../lib/mailer.js'
import {
  hashToken,
  issueTokenPair,
  verifyRefreshToken,
  setAccessCookie,
  setRefreshCookie,
  clearAccessCookie,
  clearRefreshCookie,
  verifyAccessToken,
} from '../lib/tokens.js'
import { createNotificationDoc, findUserByEmail, getUserById, publicUser } from '../lib/users.js'
import { validateDisplayName, validateEmail, validatePassword } from '../lib/validation.js'

const router = Router()

// Auth responses depend on HttpOnly cookies — never let a browser or proxy cache them.
router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})

const CODE_TTL_MS = 10 * 60 * 1000
const MAX_CODE_ATTEMPTS = 8
const ACCESS_COOKIE = 'studynest_access'
const REFRESH_COOKIE = 'studynest_refresh'

const limiter = (limit) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many attempts. Please wait a few minutes and try again.', code: 'RATE_LIMITED' },
  })

const registerLimiter = limiter(20)
const loginLimiter = limiter(30)
const codeLimiter = limiter(40)

function hashCode(email, code) {
  return createHash('sha256').update(`${email.trim().toLowerCase()}:${code}`).digest('hex')
}

function newCode(email) {
  const code = String(randomInt(0, 1000000)).padStart(6, '0')
  return {
    code,
    hash: hashCode(email, code),
    expiresAt: Date.now() + CODE_TTL_MS,
    sentAt: Date.now(),
  }
}

function isProduction() {
  const origins = (process.env.CLIENT_ORIGIN || '').toLowerCase()
  return process.env.NODE_ENV === 'production' || (Boolean(origins) && !origins.includes('localhost'))
}

/**
 * Set the refresh token as an HttpOnly cookie.
 */
function setRefreshCookieFn(res, token) {
  setRefreshCookie(res, token, isProduction())
}

/**
 * Set the access token as an HttpOnly cookie.
 */
function setAccessCookieFn(res, token) {
  setAccessCookie(res, token, isProduction())
}

/**
 * Read the refresh token from the request cookies.
 */
function readRefreshCookie(req) {
  const cookies = String(req.headers.cookie || '').split(';')
  const entry = cookies.find((item) => item.trim().startsWith(`${REFRESH_COOKIE}=`))
  return entry ? decodeURIComponent(entry.trim().slice(REFRESH_COOKIE.length + 1)) : ''
}

/**
 * Read the access token from the request cookies.
 */
function readAccessCookie(req) {
  const cookies = String(req.headers.cookie || '').split(';')
  const entry = cookies.find((item) => item.trim().startsWith(`${ACCESS_COOKIE}=`))
  return entry ? decodeURIComponent(entry.trim().slice(ACCESS_COOKIE.length + 1)) : ''
}

/**
 * Clear both the access and refresh token cookies.
 */
function clearAllCookies(res) {
  clearAccessCookie(res)
  clearRefreshCookie(res)
}

/**
 * The refresh cookie is missing, invalid, expired or revoked: clear the session
 * cookies and tell the client (200 so the browser treats it as "signed out",
 * not as a server error).
 */
function clearRefreshSession(res) {
  clearAllCookies(res)
  return res.json({ ok: true, authenticated: false, user: null })
}

/** ------------------------------------------------------- */
/* ─────────────────────────── Register ───────────────────────────── */
// POST /api/auth/register { displayName, email, password }
// Creates an unverified account and emails a 6-digit verification code.
router.post('/register', registerLimiter, async (req, res) => {
  if (!isAdminReady()) return unavailable(res, 'The server is missing its Firebase Admin credentials. Check server/.env.')
  if (!isMailReady()) return unavailable(res, 'Email delivery is not configured on the server. Check SMTP settings in server/.env.')

  const displayName = typeof req.body?.displayName === 'string' ? req.body.displayName.trim() : ''
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : ''
  const password = typeof req.body?.password === 'string' ? req.body.password : ''

  if (!validateDisplayName(displayName)) return res.status(400).json({ error: 'Name must be 2–50 characters.', code: 'INVALID_NAME' })
  if (!validateEmail(email)) return res.status(400).json({ error: 'Please enter a valid email address.', code: 'INVALID_EMAIL' })
  if (!validatePassword(password)) {
    return res.status(400).json({ error: 'Password must be 8+ characters with a letter and a number.', code: 'INVALID_PASSWORD' })
  }

  try {
    if (await findUserByEmail(email)) {
      return res.status(409).json({ error: 'An account with this email already exists.', code: 'EMAIL_TAKEN' })
    }

    const uid = randomUUID()
    const verification = newCode(email)
    const passwordHash = await bcrypt.hash(password, 10)

    await getAdminDb().collection('users').doc(uid).set({
      uid,
      displayName,
      email,
      passwordHash,
      emailVerified: false,
      verificationCodeHash: verification.hash,
      verificationExpiresAt: verification.expiresAt,
      verificationAttempts: 0,
      verificationSentAt: verification.sentAt,
      photoURL: '',
      bio: '',
      createdAt: FieldValue.serverTimestamp(),
    })

    let emailSent = true
    try {
      await sendVerificationEmail({ to: email, name: displayName, code: verification.code })
    } catch (error) {
      emailSent = false
      console.error('[auth/register] Verification email failed:', error.message)
    }

    return res.status(201).json({
      ok: true,
      requiresVerification: true,
      email,
      emailSent,
      message: emailSent
        ? 'Account created. Check your inbox for a verification code.'
        : 'Account created, but we could not send the verification email. Try resending it.',
    })
  } catch (error) {
    console.error('[auth/register]', error.message)
    return res.status(500).json({ error: 'Could not create your account. Please try again.' })
  }
})

/* ─────────────────────────── Verify email ─────────────────────────── */
// POST /api/auth/verify-email { email, code } → starts a session on success.
router.post('/verify-email', codeLimiter, async (req, res) => {
  if (!isAdminReady()) return unavailable(res, 'The server is missing its Firebase Admin credentials. Check server/.env.')

  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : ''
  const code = typeof req.body?.code === 'string' ? req.body.code.trim() : ''
  if (!validateEmail(email) || !/^\d{6}$/.test(code)) {
    return res.status(400).json({ error: 'Enter the 6-digit code we emailed you.', code: 'INVALID_CODE' })
  }

  try {
    const found = await findUserByEmail(email)
    if (!found) return res.status(400).json({ error: 'That code is not valid.', code: 'INVALID_CODE' })

    const { uid, data } = found
    const userRef = getAdminDb().collection('users').doc(uid)

    if (data.emailVerified) {
      // Idempotent: already verified — sign them in and refresh the Firestore record.
      const fresh = await saveAuthenticatedUser(userRef, uid, {
        email: data.email,
        displayName: data.displayName,
        activity: 'emailVerifiedAt',
      })
      return res.json({ ok: true, ...(await startSession(res, uid, data.email, userRef, fresh)) })
    }

    if (data.verificationAttempts >= MAX_CODE_ATTEMPTS) {
      return res.status(429).json({ error: 'Too many incorrect codes. Request a new one.', code: 'TOO_MANY_ATTEMPTS' })
    }
    if (!data.verificationExpiresAt || data.verificationExpiresAt < Date.now()) {
      return res.status(400).json({ error: 'This code has expired. Request a new one.', code: 'CODE_EXPIRED' })
    }
    if (data.verificationCodeHash !== hashCode(email, code)) {
      await userRef.update({ verificationAttempts: FieldValue.increment(1) })
      return res.status(400).json({ error: 'That code is not valid. Check it and try again.', code: 'INVALID_CODE' })
    }

    await userRef.update({
      emailVerified: true,
      verificationCodeHash: FieldValue.delete(),
      verificationExpiresAt: FieldValue.delete(),
      verificationAttempts: FieldValue.delete(),
      verificationSentAt: FieldValue.delete(),
    })

    try {
      await createNotificationDoc(uid, {
        title: 'Welcome to StudyNest!',
        message: 'Your email is verified. Upload your first notes or browse what other students have shared.',
        type: 'welcome',
      })
    } catch (error) {
      console.warn('[auth/verify] Welcome notification failed:', error.message)
    }
    try {
      await sendWelcomeEmail({ to: email, name: data.displayName })
    } catch (error) {
      console.warn('[auth/verify] Welcome email failed:', error.message)
    }

    // Persist the verified, authenticated user in Firestore (users/{uid}).
    const fresh = await saveAuthenticatedUser(userRef, uid, {
      email: data.email,
      displayName: data.displayName,
      activity: 'emailVerifiedAt',
    })
    return res.json({ ok: true, ...(await startSession(res, uid, data.email, userRef, fresh)) })
  } catch (error) {
    console.error('[auth/verify-email]', error.message)
    return res.status(500).json({ error: 'Could not verify your email. Please try again.' })
  }
})

/* ─────────────────────── Resend verification ─────────────────────── */
// POST /api/auth/resend-verification { email }
router.post('/resend-verification', registerLimiter, async (req, res) => {
  if (!isAdminReady()) return unavailable(res, 'The server is missing its Firebase Admin credentials. Check server/.env.')
  if (!isMailReady()) return unavailable(res, 'Email delivery is not configured on the server. Check SMTP settings in server/.env.')

  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : ''
  if (!validateEmail(email)) return res.status(400).json({ error: 'Please enter a valid email address.' })

  try {
    const found = await findUserByEmail(email)
    // Don't reveal whether the address exists.
    if (!found || found.data.emailVerified) return res.json({ ok: true, emailSent: true })
    if (found.data.verificationSentAt && Date.now() - found.data.verificationSentAt < 60_000) {
      return res.status(429).json({ error: 'Please wait a minute before requesting another code.', code: 'RATE_LIMITED' })
    }

    const verification = newCode(email)
    await getAdminDb().collection('users').doc(found.uid).update({
      verificationCodeHash: verification.hash,
      verificationExpiresAt: verification.expiresAt,
      verificationAttempts: 0,
      verificationSentAt: verification.sentAt,
    })
    await sendVerificationEmail({ to: email, name: found.data.displayName, code: verification.code })
    return res.json({ ok: true, emailSent: true })
  } catch (error) {
    console.error('[auth/resend-verification]', error.message)
    return res.status(502).json({ error: 'Could not send a new code right now.' })
  }
})

/* ───────────────────────────── Login ────────────────────────────── */
// POST /api/auth/login { email, password } → access token + httpOnly cookies
router.post('/login', loginLimiter, async (req, res) => {
  if (!isAdminReady()) return unavailable(res, 'The server is missing its Firebase Admin credentials. Check server/.env.')

  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : ''
  const password = typeof req.body?.password === 'string' ? req.body.password : ''
  if (!validateEmail(email) || !password) {
    return res.status(400).json({ error: 'Enter your email and password.' })
  }

  try {
    const found = await findUserByEmail(email)
    if (!found || !(await bcrypt.compare(password, found.data.passwordHash || ''))) {
      return res.status(401).json({ error: 'Incorrect email or password.', code: 'INVALID_CREDENTIALS' })
    }
    if (!found.data.emailVerified) {
      return res.status(403).json({
        error: 'Please verify your email before signing in. Check your inbox for the code.',
        code: 'EMAIL_NOT_VERIFIED',
        email,
      })
    }

    const userRef = getAdminDb().collection('users').doc(found.uid)
    // Regenerate session ID on login to prevent session fixation
    await userRef.update({ sessionId: randomUUID() })
    // Save the signed-in user to Firestore (lastLoginAt / lastSeenAt / emailVerified).
    const fresh = await saveAuthenticatedUser(userRef, found.uid, {
      email: found.data.email,
      displayName: found.data.displayName,
      activity: 'lastLoginAt',
    })
    return res.json({ ok: true, ...(await startSession(res, found.uid, found.data.email, userRef, fresh)) })
  } catch (error) {
    console.error('[auth/login]', error.message)
    return res.status(500).json({ error: 'Could not sign you in. Please try again.' })
  }
})

/* ───────────────────────── Refresh / logout / me ───────────────────────── */
// POST /api/auth/refresh (uses the httpOnly refresh cookie)
router.post('/refresh', async (req, res) => {
  if (!isAdminReady()) return unavailable(res, 'The server is missing its Firebase Admin credentials. Check server/.env.')

  const token = readRefreshCookie(req)
  if (!token) return res.json({ ok: true, authenticated: false })

  let payload
  try {
    payload = verifyRefreshToken(token)
  } catch {
    return clearRefreshSession(res)
  }

  try {
    const found = await getUserById(payload.sub)
    if (!found || !found.data.emailVerified) return clearRefreshSession(res)
    if (!found.data.refreshTokenHash || found.data.refreshTokenHash !== hashToken(token)) {
      return clearRefreshSession(res)
    }
    if (found.data.refreshTokenExpiresAt && found.data.refreshTokenExpiresAt < Date.now()) {
      return clearRefreshSession(res)
    }

    // Rotate refresh token: delete old hash, generate new pair
    const newPair = issueTokenPair(found.uid, found.data.email)
    const userRef = getAdminDb().collection('users').doc(found.uid)

    // Store new refresh token hash and expiry in Firestore
    await userRef.update({
      refreshTokenHash: newPair.refreshTokenHash,
      refreshTokenExpiresAt: newPair.refreshTokenExpiresAt,
    })

    // Set new refresh cookie
    setRefreshCookieFn(res, newPair.refreshToken)
    // Set new access cookie
    setAccessCookieFn(res, newPair.accessToken)

    // Update last seen
    const lastSeen = found.data.lastSeenAt?.toMillis?.() || 0
    const fresh =
      !lastSeen || Date.now() - lastSeen > 5 * 60 * 1000
        ? await saveAuthenticatedUser(userRef, found.uid, {
            email: found.data.email,
            displayName: found.data.displayName,
          })
        : found.data

    return res.json({ ok: true, user: publicUser(fresh, found.uid) })
  } catch (error) {
    console.error('[auth/refresh]', error.message)
    return res.status(500).json({ error: 'Could not refresh your session.' })
  }
})

// POST /api/auth/logout — revoke the refresh token stored for this user.
router.post('/logout', async (req, res) => {
  const token = readRefreshCookie(req)
  clearAllCookies(res)
  try {
    if (token && isAdminReady()) {
      const payload = verifyRefreshToken(token)
      const found = await getUserById(payload.sub)
      if (found && found.data.refreshTokenHash === hashToken(token)) {
        await getAdminDb().collection('users').doc(found.uid).update({
          refreshTokenHash: FieldValue.delete(),
          refreshTokenExpiresAt: FieldValue.delete(),
        })
      }
    }
  } catch (error) {
    /* Already logged out — nothing to revoke. */
  }
  return res.json({ ok: true })
})

/**
 * GET /api/auth/me — restore session from the access token HttpOnly cookie.
 * Unlike the Bearer-protected requireAuth, this reads the cookie and validates it.
 */
router.get('/me', async (req, res) => {
  try {
    const user = await restoreSessionFromCookie(req)
    if (user) {
      return res.json({ ok: true, user: publicUser(user, user.uid) })
    }
    // No active access session. The client then tries its refresh cookie.
    return res.json({ ok: true, user: null })
  } catch (error) {
    console.error('[auth/me]', error.message)
    return res.status(500).json({ error: 'Could not restore your session.' })
  }
})

/**
 * GET /api/auth/me/bearer — protected with Bearer token (for backward compatibility).
 * Used by legacy clients or when the access cookie is not set.
 */
router.get('/me/bearer', requireAuth, (req, res) => {
  res.json({ ok: true, user: publicUser(req.user, req.user.uid) })
})

/* ─────────────────────── Password reset by code ─────────────────────── */
// POST /api/auth/forgot-password { email }
router.post('/forgot-password', registerLimiter, async (req, res) => {
  if (!isAdminReady()) return unavailable(res, 'The server is missing its Firebase Admin credentials. Check server/.env.')
  if (!isMailReady()) return unavailable(res, 'Email delivery is not configured on the server. Check SMTP settings in server/.env.')

  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : ''
  if (!validateEmail(email)) return res.status(400).json({ error: 'Please enter a valid email address.' })

  try {
    const found = await findUserByEmail(email)
    if (!found) return res.json({ ok: true, emailSent: true }) // don't reveal account existence

    const reset = newCode(email)
    await getAdminDb().collection('users').doc(found.uid).update({
      resetCodeHash: reset.hash,
      resetExpiresAt: reset.expiresAt,
      resetAttempts: 0,
      resetSentAt: reset.sentAt,
    })
    await sendPasswordResetCodeEmail({ to: email, name: found.data.displayName, code: reset.code })
    return res.json({ ok: true, emailSent: true })
  } catch (error) {
    console.error('[auth/forgot-password]', error.message)
    return res.status(502).json({ error: 'Could not send the reset code right now.' })
  }
})

// POST /api/auth/reset-password { email, code, password }
router.post('/reset-password', codeLimiter, async (req, res) => {
  if (!isAdminReady()) return unavailable(res, 'The server is missing its Firebase Admin credentials. Check server/.env.')

  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : ''
  const code = typeof req.body?.code === 'string' ? req.body.code.trim() : ''
  const password = typeof req.body?.password === 'string' ? req.body.password : ''
  if (!validateEmail(email) || !/^\d{6}$/.test(code)) {
    return res.status(400).json({ error: 'Enter your email and the 6-digit code.', code: 'INVALID_CODE' })
  }
  if (!validatePassword(password)) {
    return res.status(400).json({ error: 'Password must be 8+ characters with a letter and a number.', code: 'INVALID_PASSWORD' })
  }

  try {
    const found = await findUserByEmail(email)
    if (!found) return res.status(400).json({ error: 'That code is not valid.', code: 'INVALID_CODE' })

    const { uid, data } = found
    const userRef = getAdminDb().collection('users').doc(uid)
    if (data.resetAttempts >= MAX_CODE_ATTEMPTS) {
      return res.status(429).json({ error: 'Too many incorrect codes. Request a new one.', code: 'TOO_MANY_ATTEMPTS' })
    }
    if (!data.resetExpiresAt || data.resetExpiresAt < Date.now()) {
      return res.status(400).json({ error: 'This code has expired. Request a new one.', code: 'CODE_EXPIRED' })
    }
    if (data.resetCodeHash !== hashCode(email, code)) {
      await userRef.update({ resetAttempts: FieldValue.increment(1) })
      return res.status(400).json({ error: 'That code is not valid.', code: 'INVALID_CODE' })
    }

    const passwordHash = await bcrypt.hash(password, 10)
    await userRef.update({
      passwordHash,
      resetCodeHash: FieldValue.delete(),
      resetExpiresAt: FieldValue.delete(),
      resetAttempts: FieldValue.delete(),
      resetSentAt: FieldValue.delete(),
      refreshTokenHash: FieldValue.delete(),
      refreshTokenExpiresAt: FieldValue.delete(),
    })
    clearAllCookies(res)

    try {
      await sendAccountUpdateEmail({ to: email, name: data.displayName, updateType: 'password-reset' })
    } catch (error) {
      console.warn('[auth/reset-password] Account email failed:', error.message)
    }
    return res.json({ ok: true, message: 'Password updated. You can now sign in.' })
  } catch (error) {
    console.error('[auth/reset-password]', error.message)
    return res.status(500).json({ error: 'Could not reset your password. Please try again.' })
  }
})

// POST /api/auth/send-password-reset — signed-in user asks for a reset code + security email.
router.post('/send-password-reset', requireAuth, async (req, res) => {
  if (!isMailReady()) return unavailable(res, 'Email delivery is not configured on the server. Check SMTP settings in server/.env.')
  try {
    const email = req.user.email
    const found = await getUserById(req.user.uid)
    const reset = newCode(email)
    await getAdminDb().collection('users').doc(req.user.uid).update({
      resetCodeHash: reset.hash,
      resetExpiresAt: reset.expiresAt,
      resetAttempts: 0,
      resetSentAt: reset.sentAt,
    })
    await sendPasswordResetCodeEmail({ to: email, name: found?.data?.displayName, code: reset.code })
    try {
      await sendAccountUpdateEmail({ to: email, name: found?.data?.displayName, updateType: 'password-reset' })
    } catch (error) {
      console.warn('[auth/send-password-reset] Security email failed:', error.message)
    }
    return res.json({ ok: true })
  } catch (error) {
    console.error('[auth/send-password-reset]', error.message)
    return res.status(502).json({ error: 'Could not send the reset code right now.' })
  }
})

// POST /api/auth/change-password { currentPassword, newPassword }
router.post('/change-password', requireAuth, async (req, res) => {
  const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : ''
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : ''
  if (!validatePassword(newPassword)) {
    return res.status(400).json({ error: 'Password must be 8+ characters with a letter and a number.' })
  }
  try {
    const found = await getUserById(req.user.uid)
    if (!found || !(await bcrypt.compare(currentPassword, found.data.passwordHash || ''))) {
      return res.status(401).json({ error: 'Your current password is incorrect.' })
    }
    const pair = issueTokenPair(found.uid, found.data.email)
    await getAdminDb().collection('users').doc(req.user.uid).update({
      passwordHash: await bcrypt.hash(newPassword, 10),
      refreshTokenHash: pair.refreshTokenHash,
      refreshTokenExpiresAt: pair.refreshTokenExpiresAt,
    })
    setRefreshCookieFn(res, pair.refreshToken)
    setAccessCookieFn(res, pair.accessToken)
    return res.json({ ok: true })
  } catch (error) {
    console.error('[auth/change-password]', error.message)
    return res.status(500).json({ error: 'Could not change your password.' })
  }
})

/* ──────────────────────── Helper functions ──────────────────────── */

/**
 * Issue and persist a new token pair, then send the refresh token as an httpOnly cookie.
 */
async function startSession(res, uid, email, userRef, userData) {
  const pair = issueTokenPair(uid, email)
  await userRef.update({
    refreshTokenHash: pair.refreshTokenHash,
    refreshTokenExpiresAt: pair.refreshTokenExpiresAt,
  })
  setRefreshCookieFn(res, pair.refreshToken)
  setAccessCookieFn(res, pair.accessToken)
  return { accessToken: pair.accessToken, user: publicUser(userData, uid) }
}

/**
 * Keep the Firestore users/{uid} document in sync after every successful auth.
 * Uses set(..., {merge:true}) so a missing document is recreated (self-healing)
 * without overwriting the original createdAt or password hash.
 */
async function saveAuthenticatedUser(userRef, uid, { email, displayName = 'Student', activity }) {
  const snapshot = await userRef.get()
  const existing = snapshot.exists ? snapshot.data() : {}
  const now = FieldValue.serverTimestamp()

  const fields = { emailVerified: true, authProvider: 'jwt', lastSeenAt: now }
  if (activity) fields[activity] = now
  if (!snapshot.exists) {
    Object.assign(fields, { uid, email, displayName, photoURL: '', bio: '', createdAt: now })
  }
  await userRef.set(fields, { merge: true })

  return {
    ...existing,
    ...fields,
    uid,
    email,
    displayName: existing.displayName || displayName,
    emailVerified: true,
    lastSeenAt: new Date().toISOString(),
    createdAt: existing.createdAt?.toDate?.()?.toISOString() || new Date().toISOString(),
  }
}

/**
 * Restore user session from the access token HttpOnly cookie.
 * Reads the studynest_access cookie, verifies the JWT, and loads the user
 * from Firestore. Used for session restoration on app startup.
 */
async function restoreSessionFromCookie(req) {
  const token = readAccessCookie(req)
  if (!token) return null

  try {
    const payload = verifyAccessToken(token)
    const snapshot = await getAdminDb().collection('users').doc(payload.sub).get()
    if (!snapshot.exists || !snapshot.data().emailVerified) return null

    return { uid: payload.sub, ...snapshot.data() }
  } catch {
    return null
  }
}

/** ------------------------------------------------------- */
/* ─────────────────────── Generic unavailable ───────────────────── */
function unavailable(res, message) {
  return res.status(503).json({ error: message, code: 'SERVER_NOT_CONFIGURED' })
}

export default router