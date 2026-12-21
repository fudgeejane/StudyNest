import { createHash, randomUUID } from 'node:crypto'
import jwt from 'jsonwebtoken'

/** Access + refresh JWTs signed with a random secret from server/.env. */
export const ACCESS_TTL = process.env.JWT_ACCESS_TTL || '15m'
export const REFRESH_TTL = process.env.JWT_REFRESH_TTL || '15d'
export const REFRESH_COOKIE_MAX_AGE = 15 * 24 * 60 * 60 * 1000

export function getJwtSecret() {
  const secret = (process.env.JWT_SECRET || '').trim()
  if (secret.length < 32) {
    throw new Error('JWT_SECRET is missing or too short in server/.env (use 32+ random characters).')
  }
  return secret
}

export function isJwtReady() {
  return (process.env.JWT_SECRET || '').trim().length >= 32
}

export function hashToken(token) {
  return createHash('sha256').update(token).digest('hex')
}

/** Generate a fresh access/refresh pair. Only the token hashes are stored. */
export function issueTokenPair(uid, email) {
  const secret = getJwtSecret()
  const accessToken = jwt.sign(
    { sub: uid, email, type: 'access' },
    secret,
    { algorithm: 'HS256', expiresIn: ACCESS_TTL, jwtid: randomUUID() },
  )
  const refreshToken = jwt.sign(
    { sub: uid, type: 'refresh' },
    secret,
    { algorithm: 'HS256', expiresIn: REFRESH_TTL, jwtid: randomUUID() },
  )
  const decodedRefresh = jwt.decode(refreshToken)
  return {
    accessToken,
    refreshToken,
    refreshTokenHash: hashToken(refreshToken),
    refreshTokenExpiresAt: decodedRefresh.exp * 1000,
  }
}

export function verifyAccessToken(token) {
  const payload = jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] })
  if (payload.type !== 'access' || !payload.sub) throw new Error('Not an access token')
  return payload
}

export function verifyRefreshToken(token) {
  const payload = jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] })
  if (payload.type !== 'refresh' || !payload.sub) throw new Error('Not a refresh token')
  return payload
}

/** Set the access token as an HttpOnly cookie on the response. */
export function setAccessCookie(res, token, isProduction) {
  res.cookie('studynest_access', token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    path: '/',
    maxAge: 15 * 60 * 1000, // 15 minutes
  })
}

/** Clear the access token cookie. */
export function clearAccessCookie(res) {
  res.clearCookie('studynest_access', { path: '/' })
}

/** Set the refresh token as an HttpOnly cookie on the response. */
export function setRefreshCookie(res, token, isProduction) {
  res.cookie('studynest_refresh', token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    path: '/',
    maxAge: REFRESH_COOKIE_MAX_AGE,
  })
}

/** Clear the refresh token cookie. */
export function clearRefreshCookie(res) {
  res.clearCookie('studynest_refresh', { path: '/' })
}
