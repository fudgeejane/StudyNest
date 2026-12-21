import {
  CLOUDINARY_PROFILE_NOT_CONFIGURED_MESSAGE,
  CLOUDINARY_PROFILE_UPLOAD_PRESET,
  CLOUDINARY_NOT_CONFIGURED_MESSAGE,
  CLOUDINARY_UPLOAD_PRESET,
  cloudinaryReady,
  cloudinaryProfileReady,
  getCloudinaryImageUploadUrl,
  getCloudinaryUploadUrl,
} from '@/config/cloudinary'
import { MAX_FILE_SIZE, MAX_FILE_SIZE_LABEL } from '@/lib/constants'
import { getFileExtension, slugify } from '@/lib/utils'
import { deleteStoredFile } from './api'

const MAX_PROFILE_PHOTO_SIZE = 5 * 1024 * 1024
const PROFILE_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']

/** Turn Cloudinary's error responses into short, human-friendly messages. */
function cloudinaryErrorMessage(status, detail = '') {
  const text = String(detail).toLowerCase()

  if (text.includes('preset') && (text.includes('not found') || text.includes('unknown'))) {
    return 'Cloudinary upload preset was not found. Check VITE_CLOUDINARY_UPLOAD_PRESET in your .env file.'
  }
  if (text.includes('unsigned') || text.includes('whitelisted')) {
    return 'Cloudinary rejected the upload. Make sure your upload preset is set to Unsigned and the cloud name is correct.'
  }
  if (status === 401) {
    return 'Cloudinary rejected the upload. Check VITE_CLOUDINARY_CLOUD_NAME and make sure the upload preset is Unsigned.'
  }
  if (text.includes('format') || text.includes('not allowed')) {
    return 'This file type is not allowed by your Cloudinary upload preset. Allowed formats: PDF, DOC, DOCX, PPT, PPTX, TXT.'
  }
  if (status === 413 || text.includes('too large')) {
    return `File is too large. The maximum size is ${MAX_FILE_SIZE_LABEL}.`
  }
  return detail || `Upload failed (${status}). Please try again.`
}

/** Upload a profile image as profiles/{uid}/{timestamp} and return its URL. */
export async function uploadProfilePhoto(file, uid) {
  if (!cloudinaryProfileReady) {
    throw new Error(CLOUDINARY_PROFILE_NOT_CONFIGURED_MESSAGE)
  }
  if (!PROFILE_PHOTO_TYPES.includes(file.type)) {
    throw new Error('Choose a JPG, PNG, or WebP image.')
  }
  if (file.size > MAX_PROFILE_PHOTO_SIZE) {
    throw new Error('Profile photos must be 5 MB or smaller.')
  }

  const publicId = `profiles/${uid}/${Date.now()}`
  const formData = new FormData()
  formData.append('file', file)
  formData.append('upload_preset', CLOUDINARY_PROFILE_UPLOAD_PRESET)
  formData.append('public_id', publicId)

  let response
  try {
    response = await fetch(getCloudinaryImageUploadUrl(), { method: 'POST', body: formData })
  } catch {
    throw new Error('Network error while uploading. Check your connection and try again.')
  }

  let data = {}
  try {
    data = await response.json()
  } catch {
    // A non-JSON response is reported as an upload failure below.
  }
  if (
    !response.ok ||
    !data.secure_url ||
    data.public_id !== publicId ||
    data.resource_type !== 'image'
  ) {
    const detail = data?.error?.message || ''
    const message = /format|not allowed/i.test(detail)
      ? 'Choose a JPG, PNG, or WebP image and check the Cloudinary upload preset allowed formats.'
      : detail || cloudinaryErrorMessage(response.status, '')
    throw new Error(
      message,
    )
  }
  return data.secure_url
}

/**
 * Upload a note file straight to Cloudinary as a raw asset at
 * notes/{uid}/{timestamp}-{name}.{ext} (the public ID keeps the extension).
 *
 * Returns { fileURL, fileName, fileSize, fileType, storagePath, extension }.
 * `storagePath` is the Cloudinary public ID, `fileURL` the secure delivery URL.
 */
export function uploadNoteFile(file, uid, onProgress) {
  if (!cloudinaryReady) {
    return Promise.reject(new Error(CLOUDINARY_NOT_CONFIGURED_MESSAGE))
  }

  const extension = getFileExtension(file.name)
  const baseName = file.name.slice(0, -(extension.length + 1)) || 'notes'
  const publicId = `notes/${uid}/${Date.now()}-${slugify(baseName)}.${extension}`

  const formData = new FormData()
  formData.append('file', file)
  formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET)
  // For raw files Cloudinary expects the extension inside the public ID.
  // (Request public_id overrides the preset unless "Disallow public ID" is on.)
  formData.append('public_id', publicId)
  formData.append('filename_override', file.name)

  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest()
    request.open('POST', getCloudinaryUploadUrl())

    request.upload.addEventListener('progress', (event) => {
      if (onProgress && event.lengthComputable) {
        onProgress(Math.min(99, Math.round((event.loaded / event.total) * 100)))
      }
    })

    request.addEventListener('load', () => {
      let data = {}
      try {
        data = JSON.parse(request.responseText || '{}')
      } catch {
        /* Non-JSON response — handled below. */
      }

      if (request.status < 200 || request.status >= 300 || !data.secure_url || !data.public_id) {
        reject(new Error(cloudinaryErrorMessage(request.status, data?.error?.message)))
        return
      }

      if (data.public_id !== publicId) {
        reject(
          new Error(
            'Cloudinary stored the file under a different public ID. In your upload preset, turn off “Disallow public ID” and remove any folder or public ID prefix, then try again.',
          ),
        )
        return
      }

      if (typeof data.bytes === 'number' && data.bytes > MAX_FILE_SIZE) {
        reject(new Error(`File is too large. The maximum size is ${MAX_FILE_SIZE_LABEL}.`))
        return
      }

      // Keep the exact delivery details visible: raw assets are sensitive to
      // the extension inside public_id and to the delivery type.
      console.info('[storage] Cloudinary upload result', {
        public_id: data.public_id,
        resource_type: data.resource_type,
        type: data.type,
        version: data.version,
        secure_url: data.secure_url,
      })

      if (onProgress) onProgress(100)
      resolve({
        fileURL: data.secure_url,
        fileName: file.name,
        fileSize: data.bytes || file.size,
        fileType: file.type || extension,
        storagePath: data.public_id,
        extension,
      })
    })

    request.addEventListener('error', () => {
      reject(new Error('Network error while uploading. Check your connection and try again.'))
    })
    request.addEventListener('abort', () => reject(new Error('Upload was cancelled.')))

    request.send(formData)
  })
}

/**
 * Best-effort delete through the backend (which holds the Cloudinary API secret).
 * A missing or unreachable file service should never block deleting the note.
 */
export async function deleteNoteFile(publicId) {
  if (!publicId) return false
  try {
    const result = await deleteStoredFile(publicId)
    if (!result.ok) {
      console.warn('Could not delete stored file:', result.error)
      return false
    }
    return true
  } catch (error) {
    console.warn('Could not delete stored file:', error)
    return false
  }
}
