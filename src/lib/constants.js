export const SUBJECTS = [
  'Mathematics',
  'Science',
  'English',
  'Filipino',
  'Social Studies',
  'History',
  'Computer Science',
  'Engineering',
  'Business & Accountancy',
  'Psychology',
  'Law',
  'Medicine & Nursing',
  'Education',
  'Arts & Design',
  'Other',
]

export const CATEGORIES = [
  'Lecture Notes',
  'Reviewer',
  'Summary',
  'Practice Exam',
  'Assignment',
  'Cheat Sheet',
  'Project',
  'Other',
]

/** File formats we accept, mapped to their expected MIME types. */
export const ALLOWED_FILE_TYPES = {
  pdf: ['application/pdf'],
  doc: ['application/msword'],
  docx: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  ppt: ['application/vnd.ms-powerpoint'],
  pptx: ['application/vnd.openxmlformats-officedocument.presentationml.presentation'],
  txt: ['text/plain'],
}

export const ACCEPTED_FILE_EXTENSIONS = Object.keys(ALLOWED_FILE_TYPES)

/** Value for the <input type="file" accept="..." /> attribute. */
export const FILE_ACCEPT =
  '.pdf,.doc,.docx,.ppt,.pptx,.txt,' +
  Object.values(ALLOWED_FILE_TYPES)
    .flat()
    .join(',')

/** 15 MB — must match firestore.rules and the upload validators. */
export const MAX_FILE_SIZE = 15 * 1024 * 1024
export const MAX_FILE_SIZE_LABEL = '15 MB'

export const MAX_TITLE_LENGTH = 120
export const MIN_TITLE_LENGTH = 4
export const MAX_DESCRIPTION_LENGTH = 1000
export const MIN_DESCRIPTION_LENGTH = 15

export const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'popular', label: 'Most downloaded' },
]

export const NOTES_PAGE_LIMIT = 100

/** When "true", newly uploaded notes stay pending until an admin approves them. */
export const MODERATION_ENABLED = import.meta.env.VITE_MODERATION_ENABLED === 'true'

export const SITE_NAME = 'StudyNest'
export const SITE_TAGLINE = 'Share notes. Study smarter.'

const defaultApiUrl = import.meta.env.DEV ? 'http://localhost:5050' : ''
const configuredApiUrl = (import.meta.env.VITE_API_URL || defaultApiUrl).replace(/\/$/, '')
const isLocalApiUrl = /^https?:\/\/(localhost|127\.0\.0\.1):5050$/i.test(configuredApiUrl)

/**
 * In development, route the local API through Vite's /api proxy. This avoids
 * cross-origin calls and keeps the browser on the app origin. A mis-set
 * VITE_API_URL pointing to Vite itself would otherwise 404 against the SPA.
 */
export const API_URL =
  import.meta.env.DEV && (isLocalApiUrl || /localhost:5173$/i.test(configuredApiUrl))
    ? ''
    : configuredApiUrl
