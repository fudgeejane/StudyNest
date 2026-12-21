import {
  ALLOWED_FILE_TYPES,
  MAX_DESCRIPTION_LENGTH,
  MAX_FILE_SIZE,
  MAX_FILE_SIZE_LABEL,
  MAX_TITLE_LENGTH,
  MIN_DESCRIPTION_LENGTH,
  MIN_TITLE_LENGTH,
  SUBJECTS,
  CATEGORIES,
} from './constants'
import { getFileExtension } from './utils'

/**
 * Client-side validation. These rules are a friendly first line of defense —
 * the Cloudinary upload preset and Firestore rules validate again.
 */

export function validateDisplayName(name = '') {
  const value = name.trim()
  if (!value) return 'Please enter your name.'
  if (value.length < 2) return 'Name must be at least 2 characters.'
  if (value.length > 50) return 'Name must be 50 characters or fewer.'
  return ''
}

export function validateEmail(email = '') {
  const value = email.trim()
  if (!value) return 'Please enter your email address.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) return 'Please enter a valid email address.'
  return ''
}

export function validatePassword(password = '', { requireStrong = true } = {}) {
  if (!password) return 'Please enter your password.'
  if (!requireStrong) return ''
  if (password.length < 8) return 'Password must be at least 8 characters.'
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Password must include at least one letter and one number.'
  }
  return ''
}

export function validateTitle(title = '') {
  const value = title.trim()
  if (!value) return 'Please add a title.'
  if (value.length < MIN_TITLE_LENGTH) return `Title must be at least ${MIN_TITLE_LENGTH} characters.`
  if (value.length > MAX_TITLE_LENGTH) return `Title must be ${MAX_TITLE_LENGTH} characters or fewer.`
  return ''
}

export function validateDescription(description = '') {
  const value = description.trim()
  if (!value) return 'Please add a short description.'
  if (value.length < MIN_DESCRIPTION_LENGTH) {
    return `Description must be at least ${MIN_DESCRIPTION_LENGTH} characters.`
  }
  if (value.length > MAX_DESCRIPTION_LENGTH) {
    return `Description must be ${MAX_DESCRIPTION_LENGTH} characters or fewer.`
  }
  return ''
}

export function validateSubject(subject = '') {
  return SUBJECTS.includes(subject) ? '' : 'Please choose a subject.'
}

export function validateCategory(category = '') {
  return CATEGORIES.includes(category) ? '' : 'Please choose a category.'
}

/** Returns '' when valid, otherwise a message explaining what is wrong. */
export function validateFile(file) {
  if (!file) return 'Please choose a file to upload.'
  const extension = getFileExtension(file.name)
  const allowedTypes = ALLOWED_FILE_TYPES[extension]

  if (!allowedTypes) {
    return 'Unsupported file type. Please upload a PDF, DOC, DOCX, PPT, PPTX, or TXT file.'
  }
  // Some browsers report an empty MIME type; only check when one is provided.
  if (file.type && !allowedTypes.includes(file.type)) {
    return 'The file content doesn’t match its extension. Please choose a valid document.'
  }
  if (file.size === 0) return 'This file is empty. Please choose another file.'
  if (file.size > MAX_FILE_SIZE) {
    return `File is too large. The maximum size is ${MAX_FILE_SIZE_LABEL}.`
  }
  return ''
}

export function validateNoteForm(values) {
  return {
    title: validateTitle(values.title),
    description: validateDescription(values.description),
    subject: validateSubject(values.subject),
    category: validateCategory(values.category),
  }
}

export function hasErrors(errors) {
  return Object.values(errors).some(Boolean)
}
