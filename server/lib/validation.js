/** Shared validation rules — mirrors src/lib/constants.js and firestore.rules. */

export const SUBJECTS = [
  'Mathematics', 'Science', 'English', 'Filipino', 'Social Studies', 'History',
  'Computer Science', 'Engineering', 'Business & Accountancy', 'Psychology',
  'Law', 'Medicine & Nursing', 'Education', 'Arts & Design', 'Other',
]

export const CATEGORIES = [
  'Lecture Notes', 'Reviewer', 'Summary', 'Practice Exam', 'Assignment',
  'Cheat Sheet', 'Project', 'Other',
]

export const ALLOWED_EXTENSIONS = ['pdf', 'doc', 'docx', 'ppt', 'pptx', 'txt']
export const MAX_FILE_SIZE = 15 * 1024 * 1024
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
export const NOTE_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/
export const NOTIFICATION_TYPES = ['welcome', 'upload', 'approval', 'account', 'info']

export function validateEmail(value) {
  return typeof value === 'string' && EMAIL_PATTERN.test(value.trim())
}

export function validateDisplayName(value) {
  return typeof value === 'string' && value.trim().length >= 2 && value.trim().length <= 50
}

export function validatePassword(value) {
  return typeof value === 'string' && value.length >= 8 && /[A-Za-z]/.test(value) && /[0-9]/.test(value)
}

export function fileExtension(name = '') {
  return String(name).split('.').pop()?.toLowerCase() || ''
}

/** Returns an error message, or '' when the note fields are valid. */
export function validateNoteFields(body, uid) {
  const title = typeof body.title === 'string' ? body.title.trim() : ''
  const description = typeof body.description === 'string' ? body.description.trim() : ''
  if (title.length < 4 || title.length > 120) return 'Title must be between 4 and 120 characters.'
  if (description.length < 15 || description.length > 1000) {
    return 'Description must be between 15 and 1000 characters.'
  }
  if (!SUBJECTS.includes(body.subject)) return 'Please choose a valid subject.'
  if (!CATEGORIES.includes(body.category)) return 'Please choose a valid category.'

  const fileURL = typeof body.fileURL === 'string' ? body.fileURL : ''
  if (!/^https:\/\//.test(fileURL) || fileURL.length > 2000) return 'Invalid file URL.'

  const fileName = typeof body.fileName === 'string' ? body.fileName : ''
  if (fileName.length < 1 || fileName.length > 255 || !/\.(pdf|doc|docx|ppt|pptx|txt)$/i.test(fileName)) {
    return 'Unsupported file name.'
  }
  if (typeof body.fileSize !== 'number' || body.fileSize <= 0 || body.fileSize > MAX_FILE_SIZE) {
    return 'File size is invalid or too large.'
  }
  if (typeof body.fileType !== 'string' || body.fileType.length > 150) return 'Invalid file type.'
  if (typeof body.storagePath !== 'string') return 'Invalid storage path.'
  const pathPattern = new RegExp(`^notes/${uid}/[A-Za-z0-9._-]+$`)
  if (!pathPattern.test(body.storagePath)) return 'The file must live in your own folder.'

  if (!['pending', 'approved'].includes(body.status)) return 'Invalid note status.'
  return ''
}

export function validateNoteMetadata(body) {
  const title = typeof body.title === 'string' ? body.title.trim() : ''
  const description = typeof body.description === 'string' ? body.description.trim() : ''
  if (title.length < 4 || title.length > 120) return 'Title must be between 4 and 120 characters.'
  if (description.length < 15 || description.length > 1000) {
    return 'Description must be between 15 and 1000 characters.'
  }
  if (!SUBJECTS.includes(body.subject)) return 'Please choose a valid subject.'
  if (!CATEGORIES.includes(body.category)) return 'Please choose a valid category.'
  return ''
}
