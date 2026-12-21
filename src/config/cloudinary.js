/**
 * Cloudinary file storage configuration.
 *
 * Uploads go straight from the browser to Cloudinary using **unsigned**
 * upload presets, so only public identifiers are needed here. Notes and
 * profile photos use separate presets because their allowed formats differ.
 * The API secret stays on the Express server (server/.env).
 */
export const CLOUDINARY_CLOUD_NAME = (import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || '').trim()
export const CLOUDINARY_UPLOAD_PRESET = (import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || '').trim()
export const CLOUDINARY_PROFILE_UPLOAD_PRESET =
  (import.meta.env.VITE_CLOUDINARY_PROFILE_UPLOAD_PRESET || '').trim()

/** True when both public Cloudinary settings are present. */
export const cloudinaryReady = Boolean(CLOUDINARY_CLOUD_NAME && CLOUDINARY_UPLOAD_PRESET)
export const cloudinaryProfileReady = Boolean(
  CLOUDINARY_CLOUD_NAME && CLOUDINARY_PROFILE_UPLOAD_PRESET,
)

export const CLOUDINARY_NOT_CONFIGURED_MESSAGE =
  'File storage is not configured yet. Add VITE_CLOUDINARY_CLOUD_NAME and VITE_CLOUDINARY_UPLOAD_PRESET to the .env file (see .env.example) and restart the app.'
export const CLOUDINARY_PROFILE_NOT_CONFIGURED_MESSAGE =
  'Profile photo storage is not configured yet. Add VITE_CLOUDINARY_CLOUD_NAME and VITE_CLOUDINARY_PROFILE_UPLOAD_PRESET to the .env file and restart the app.'

/** Raw uploads keep documents byte-for-byte intact (PDF, Office files, TXT). */
export function getCloudinaryUploadUrl(cloudName = CLOUDINARY_CLOUD_NAME) {
  return `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/raw/upload`
}

/** Profile photos are uploaded as image assets using their own unsigned preset. */
export function getCloudinaryImageUploadUrl(cloudName = CLOUDINARY_CLOUD_NAME) {
  return `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`
}
