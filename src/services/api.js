import { API_URL, MODERATION_ENABLED } from '@/lib/constants'

/**
 * REST client for the StudyNest backend.
 *
 * Authentication is cookie-based: short-lived access token and long-lived
 * refresh token live in HttpOnly cookies set by the server. The browser
 * automatically sends these cookies for same-site requests when credentials:
 * 'include' is used. No tokens are stored in localStorage or sessionStorage.
 *
 * A 401 transparently refreshes the access token once and retries the request,
 * using the refresh token cookie.
 */
const API_BASE = API_URL.replace(/\/+$/, '')

/** Share one refresh request between concurrent API calls. */
let refreshSessionPromise = null

export class ApiError extends Error {
  constructor(message, { status = 0, code = '', data = {} } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.data = data
  }
}

/** Read the access token from the HttpOnly cookie via the /api/auth/me endpoint. */
export async function getAccessTokenFromCookie() {
  try {
    const response = await fetch(`${API_BASE}/api/auth/me`, {
      credentials: 'include',
    })
    const data = await response.json()
    return response.ok ? data.user : null
  } catch {
    return null
  }
}

/** Check if the user is authenticated by reading the access cookie. */
export async function isAuthenticated() {
  try {
    const response = await fetch(`${API_BASE}/api/auth/me`, {
      credentials: 'include',
    })
    return response.ok ? true : false
  } catch {
    return false
  }
}

/** Request a fresh access token using the httpOnly refresh cookie. */
async function requestSessionRefresh() {
  const response = await fetch(`${API_BASE}/api/auth/refresh`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  })
  const data = await response.json()
  if (!response.ok) {
    throw new ApiError(data.error || 'Your session has expired.', {
      status: response.status,
      code: data.code || 'INVALID_REFRESH_TOKEN',
    })
  }
  // After refresh, the new access cookie is automatically set on the browser.
  // The user state is returned so the UI can update.
  if (!data.user) {
    clearAccessToken()
    return null
  }
  return data.user
}

/** Request a fresh access token using the httpOnly refresh cookie. */
export function refreshSession() {
  if (!refreshSessionPromise) {
    refreshSessionPromise = requestSessionRefresh().finally(() => {
      refreshSessionPromise = null
    })
  }
  return refreshSessionPromise
}

/** Share one refresh request between concurrent API calls. */
let accessToken = null

export function getAccessToken() {
  return accessToken
}

export function setAccessToken(token) {
  accessToken = token || ''
  // No longer stored in sessionStorage - persists via HttpOnly cookie
}

export function clearAccessToken() {
  accessToken = ''
}

/*
 * Cookie-based API fetch.
 * - credentials: 'include' sends the HttpOnly access & refresh cookies
 * - No Authorization header needed - the access cookie is validated server-side
 * - On 401, silently refresh the access token and retry once
 */
async function request(path, { method = 'GET', body, auth = true, retry = true, raw = false } = {}) {
  const headers = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  const fetchOnce = () =>
    fetch(`${API_BASE}/api/${path}`, {
      method,
      headers,
      credentials: 'include',
      body: body === undefined ? undefined : JSON.stringify(body),
    })

  let response
  try {
    response = await fetchOnce()
  } catch {
    if (retry && method === 'GET') {
      try {
        response = await fetchOnce()
      } catch {
        throw new ApiError('Could not reach the server. Check your connection.', {
          code: 'NETWORK_ERROR',
        })
      }
    } else {
      throw new ApiError('Could not reach the server. Check your connection.', {
        code: 'NETWORK_ERROR',
      })
    }
  }

  if (!response.ok) {
    let data = {}
    try {
      data = await response.json()
    } catch {
      // Non-JSON error body (e.g. a proxy or gateway error page); fall back to the status text.
    }
    const error = new ApiError(data.error || `Request failed (${response.status}).`, {
      status: response.status,
      code: data.code || '',
      data,
    })

    // 401 (access token expired) → silently refresh once and retry
    if (response.status === 401 && auth && retry) {
      try {
        await refreshSession()
        return request(path, { method, body, auth, retry: false, raw })
      } catch {
        clearAccessToken()
        throw error
      }
    }

    // 5xx → retry once
    if (response.status >= 500 && retry) {
      return request(path, { method, body, auth, retry: false, raw })
    }

    throw error
  }

  if (raw) return response
  return parse(response)
}

/* ───────────────────────── Parse JSON response ───────────────────── */
function parse(response) {
  try {
    return response.json()
  } catch {
    return {}
  }
}

/* ───────────────────────── Authentication ───────────────────────── */

export async function registerUser(payload) {
  return request('auth/register', { method: 'POST', body: payload, auth: false })
}

export async function verifyEmail(email, code) {
  const data = await request('auth/verify-email', { method: 'POST', body: { email, code }, auth: false })
  setAccessToken(data.accessToken)
  return data.user
}

export async function resendVerification(email) {
  return request('auth/resend-verification', { method: 'POST', body: { email }, auth: false })
}

export async function loginUser(email, password) {
  const data = await request('auth/login', { method: 'POST', body: { email, password }, auth: false })
  setAccessToken(data.accessToken)
  return data.user
}

export async function logoutUser() {
  try {
    await request('auth/logout', { method: 'POST' })
  } finally {
    clearAccessToken()
  }
}

export async function getMe() {
  const data = await request('auth/me', { auth: false })
  return data.user
}

export async function forgotPassword(email) {
  return request('auth/forgot-password', { method: 'POST', body: { email }, auth: false })
}

export async function resetPassword(email, code, password) {
  return request('auth/reset-password', {
    method: 'POST',
    body: { email, code, password },
    auth: false,
  })
}

export async function sendPasswordReset() {
  return request('auth/send-password-reset', { method: 'POST' })
}

export async function changePassword(currentPassword, newPassword) {
  return request('auth/change-password', { method: 'POST', body: { currentPassword, newPassword } })
}

/* ───────────────────────── Notes ───────────────────────── */

export async function fetchNotes(max = 100) {
  const data = await request(`notes?limit=${max}`, { auth: false })
  return data.notes || []
}

export async function fetchRecentNotes(count = 3) {
  const notes = await fetchNotes(count + 10)
  return notes.filter((note) => !note.status || note.status === 'approved').slice(0, count)
}

export async function fetchNotesCount() {
  const data = await request('notes/count', { auth: false })
  return data.count || 0
}

export async function fetchNoteById(id) {
  const data = await request(`notes/${encodeURIComponent(id)}`, { auth: false })
  return data.note || null
}

export async function recordNoteView(id) {
  return request(`notes/${encodeURIComponent(id)}/view`, { method: 'POST' })
}

export async function fetchNoteComments(id) {
  const data = await request(`notes/${encodeURIComponent(id)}/comments`)
  return data.comments || []
}

export async function createNoteComment(id, text, parentId = '') {
  const data = await request(`notes/${encodeURIComponent(id)}/comments`, {
    method: 'POST',
    body: { text, parentId },
  })
  return data.comment
}

export async function updateNoteComment(noteId, commentId, text) {
  const data = await request(
    `notes/${encodeURIComponent(noteId)}/comments/${encodeURIComponent(commentId)}`,
    { method: 'PATCH', body: { text } },
  )
  return data.comment
}

export async function deleteNoteComment(noteId, commentId) {
  const data = await request(
    `notes/${encodeURIComponent(noteId)}/comments/${encodeURIComponent(commentId)}`,
    { method: 'DELETE' },
  )
  return data.comment
}

export async function setNoteCommentLike(noteId, commentId, liked) {
  const data = await request(
    `notes/${encodeURIComponent(noteId)}/comments/${encodeURIComponent(commentId)}/like`,
    { method: 'PUT', body: { liked } },
  )
  return data.comment
}

export async function fetchNotesByUploader() {
  const data = await request('notes/mine')
  return data.notes || []
}

export async function fetchNotesByUploaderId(uid) {
  const data = await request(`notes/uploader/${encodeURIComponent(uid)}`, { auth: false })
  return data.notes || []
}

export async function createNote({ file, ...details }) {
  const data = await request('notes', {
    method: 'POST',
    body: {
      ...file,
      ...details,
      status: MODERATION_ENABLED ? 'pending' : 'approved',
    },
  })
  return data.id
}

export async function updateNote(id, values) {
  return request(`notes/${encodeURIComponent(id)}`, { method: 'PATCH', body: values })
}

export async function deleteNoteRecord(id) {
  return request(`notes/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export async function incrementDownloadCount(id) {
  try {
    await request(`notes/${encodeURIComponent(id)}/download`, { method: 'POST', auth: false })
  } catch {
    // A failed counter update should never stop a student from downloading.
  }
}

/* ───────────────────────── Notifications ───────────────────────── */

export async function fetchNotifications() {
  const data = await request('notifications')
  return data.notifications || []
}

export async function createNotification(title, message, type = 'info') {
  return request('notifications', { method: 'POST', body: { title, message, type } })
}

export async function markNotificationRead(id) {
  return request(`notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH' })
}

export async function markAllNotificationsRead() {
  return request('notifications/read-all', { method: 'PATCH' })
}

export async function deleteNotificationRecord(id) {
  return request(`notifications/${encodeURIComponent(id)}/delete`, { method: 'DELETE' })
}

/* ───────────────────────── Profile ───────────────────────── */

export async function updateMyProfile(values) {
  return request('users/me', { method: 'PATCH', body: values })
}

export async function fetchPublicProfile(uid) {
  const data = await request(`users/profiles/${encodeURIComponent(uid)}`, { auth: false })
  return data.profile || null
}

/* ───────────────────────── Email helpers ───────────────────────── */

export function sendWelcomeEmail() {
  return request('email/welcome', { method: 'POST' })
}

export function sendAccountUpdateEmail(updateType) {
  return request('email/account-update', { method: 'POST', body: { updateType } })
}

/** Permanently remove a note file from Cloudinary (signed on the backend). */
export function deleteStoredFile(publicId) {
  return request('files/delete', { method: 'POST', body: { publicId } })
}

/** URL of the backend proxy that streams a note's stored file. */
export function getNoteFileUrl(noteId, { download = false } = {}) {
  const path = `notes/${encodeURIComponent(noteId)}/file`
  return download ? `${API_BASE}/api/${path}?download=1` : `${API_BASE}/api/${path}`
}

/**
 * Fetch a note file through the API as a Blob (for download / open-in-tab,
 * where an Authorization header cannot be attached by the browser).
 */
export async function fetchNoteFileBlob(noteId, { download = false, auth = true } = {}) {
  const response = await request(
    `notes/${encodeURIComponent(noteId)}/file${download ? '?download=1' : ''}`,
    { auth, raw: true },
  )
  return response.blob()
}