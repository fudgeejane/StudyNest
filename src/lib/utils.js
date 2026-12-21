import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

/** Merge Tailwind classes without conflicts (shadcn/ui convention). */
export function cn(...inputs) {
  return twMerge(clsx(inputs))
}

/** Convert a Firestore Timestamp, Date, or string into a JS Date. */
export function toDate(value) {
  if (!value) return null
  if (typeof value.toDate === 'function') return value.toDate()
  if (value instanceof Date) return value
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

export function formatDate(value) {
  const date = toDate(value)
  if (!date) return 'Unknown date'
  return new Intl.DateTimeFormat('en', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date)
}

const RELATIVE_UNITS = [
  ['year', 60 * 60 * 24 * 365],
  ['month', 60 * 60 * 24 * 30],
  ['week', 60 * 60 * 24 * 7],
  ['day', 60 * 60 * 24],
  ['hour', 60 * 60],
  ['minute', 60],
]

/** "just now", "5 minutes ago", "3 days ago"... */
export function formatRelativeTime(value) {
  const date = toDate(value)
  if (!date) return ''
  const seconds = Math.round((date.getTime() - Date.now()) / 1000)
  if (Math.abs(seconds) < 45) return 'just now'

  const formatter = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
  for (const [unit, unitSeconds] of RELATIVE_UNITS) {
    if (Math.abs(seconds) >= unitSeconds) {
      return formatter.format(Math.round(seconds / unitSeconds), unit)
    }
  }
  return 'just now'
}

export function formatBytes(bytes) {
  if (!bytes && bytes !== 0) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/** 1234 -> "1.2k" */
export function formatCount(value = 0) {
  const number = Number(value) || 0
  if (number < 1000) return String(number)
  if (number < 1_000_000) return `${(number / 1000).toFixed(number % 1000 === 0 ? 0 : 1)}k`
  return `${(number / 1_000_000).toFixed(1)}m`
}

export function getInitials(name = '') {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') || '?'
  )
}

export function getFileExtension(fileName = '') {
  return fileName.split('.').pop()?.toLowerCase() || ''
}

export function truncate(text = '', length = 140) {
  if (text.length <= length) return text
  return `${text.slice(0, length).trimEnd()}…`
}

/** Make a user-entered string safe to use inside a Cloudinary public ID. */
export function slugify(text = '') {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'file'
  )
}

/**
 * Force a download for Cloudinary-hosted files by adding the `fl_attachment`
 * delivery flag. Non-Cloudinary URLs are returned unchanged.
 */
export function getDownloadUrl(fileURL = '') {
  if (!fileURL || !fileURL.includes('res.cloudinary.com')) return fileURL
  if (fileURL.includes('fl_attachment')) return fileURL
  return fileURL.replace(/\/(raw|image|video)\/upload\//, '/$1/upload/fl_attachment/')
}

const AUTH_ERROR_MESSAGES = {
  'auth/email-already-in-use': 'An account with this email already exists. Try logging in instead.',
  'auth/invalid-email': 'That email address doesn’t look right. Please check it.',
  'auth/user-disabled': 'This account has been disabled. Please contact support.',
  'auth/user-not-found': 'No account found with this email.',
  'auth/wrong-password': 'Incorrect email or password.',
  'auth/invalid-credential': 'Incorrect email or password.',
  'auth/weak-password': 'Password is too weak. Use at least 8 characters.',
  'auth/too-many-requests': 'Too many attempts. Please wait a moment and try again.',
  'auth/network-request-failed': 'Network error. Check your connection and try again.',
  'auth/missing-password': 'Please enter your password.',
}

/** Turn Firebase / Firestore errors into short, human-friendly messages. */
export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (!error) return fallback
  const code = error.code || ''
  if (AUTH_ERROR_MESSAGES[code]) return AUTH_ERROR_MESSAGES[code]
  if (code === 'permission-denied') {
    return 'You don’t have permission to do that.'
  }
  if (code === 'unavailable' || code === 'failed-precondition') {
    return 'We couldn’t reach the server. Check your connection and try again.'
  }
  if (typeof error === 'string') return error
  return error.message || fallback
}
