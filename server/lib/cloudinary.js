import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const cloudinary = require('cloudinary')

/**
 * Cloudinary helper for the Express backend.
 *
 * Note uploads use an unsigned preset. The API secret stays on the server for
 * signed profile-photo uploads and deletes; credentials are read from server/.env.
 */
export function getCloudinaryConfig() {
  return {
    cloudName: (process.env.CLOUDINARY_CLOUD_NAME || '').trim(),
    apiKey: (process.env.CLOUDINARY_API_KEY || '').trim(),
    apiSecret: (process.env.CLOUDINARY_API_SECRET || '').trim(),
  }
}

export function isCloudinaryReady() {
  const { cloudName, apiKey, apiSecret } = getCloudinaryConfig()
  return Boolean(cloudName && apiKey && apiSecret)
}

// Configure the Cloudinary SDK once with server credentials so cloudinary.url()
// can fall back to cloud_name / api_secret from config.
const { cloudName, apiKey, apiSecret } = getCloudinaryConfig()
cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret })

// res.cloudinary.com/<cloud>/<resource_type>/<type>/<optional signature>/<optional version>/<public_id>
const CLOUDINARY_FILE_URL_PATTERN =
  /res\.cloudinary\.com\/[^/]+\/(image|video|raw)\/(upload|authenticated|private)\/(?:s--[^/]+--\/)?(?:v(\d+)\/)?(.+?)(?:\?.*)?$/

function safeDecode(value) {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

/**
 * Read the delivery details Cloudinary encoded in a stored secure URL.
 * Returns null for non-Cloudinary URLs.
 */
export function parseCloudinaryFileUrl(fileURL = '') {
  const match = String(fileURL).match(CLOUDINARY_FILE_URL_PATTERN)
  if (!match) return null
  return {
    resourceType: match[1],
    type: match[2],
    version: match[3] || '',
    publicId: safeDecode(match[4]),
  }
}

/**
 * Build a URL the backend can fetch a stored asset from.
 *
 * Public ("upload") assets use the normal delivery URL. Private
 * ("authenticated"/"private") assets use Cloudinary's signed download API
 * instead of a delivery URL, because a delivery URL only works when its
 * signature, delivery type, and version all match the stored asset exactly.
 *
 * For raw assets the file extension is part of the public ID, so no separate
 * `format` is passed (doing so would request "file.pdf.pdf").
 */
export function createAssetFetchUrl({
  publicId,
  resourceType = 'raw',
  type = 'upload',
  version = '',
  format,
}) {
  const { cloudName, apiKey, apiSecret } = getCloudinaryConfig()
  if (!cloudName) throw new Error('Cloudinary is not configured.')

  if (type === 'authenticated' || type === 'private') {
    if (!apiKey || !apiSecret) {
      throw new Error('Cloudinary API credentials are required for private files.')
    }
    return cloudinary.utils.private_download_url(publicId, format, {
      resource_type: resourceType,
      type,
    })
  }

  // For raw assets, ensure the delivery type and options are correct.
  // Raw assets keep the extension in the public ID, so no separate `format`
  // should be passed (doing so would request "file.pdf.pdf").
  const rawAsset = resourceType === 'raw'
  const deliveryType = type === 'raw' ? 'raw' : type

  return cloudinary.url(publicId, {
    resource_type: resourceType,
    type: deliveryType,
    secure: true,
    force_version: Boolean(version),
    ...(version && rawAsset ? { version } : {}),
    ...(format && !rawAsset ? { format } : {}),
  })
}

/**
 * Permanently delete a raw asset from Cloudinary by its public ID.
 * Uses the Upload API destroy endpoint with a SHA-1 signature.
 * Returns "ok" or "not found" (already gone).
 */
export async function destroyCloudinaryFile(publicId) {
  const { cloudName, apiKey, apiSecret } = getCloudinaryConfig()
  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error('Cloudinary is not configured.')
  }

  const timestamp = String(Math.floor(Date.now() / 1000))
  const params = {
    invalidate: 'true',
    public_id: publicId,
    timestamp,
  }

  // Cloudinary signature: sorted params joined as key=value&..., then api_secret, SHA-1 hex.
  const toSign = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join('&')
  const signature = createHash('sha1').update(`${toSign}${apiSecret}`).digest('hex')

  const body = new URLSearchParams({ ...params, api_key: apiKey, signature })

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/raw/destroy`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
      signal: AbortSignal.timeout(15000),
    },
  )

  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(data?.error?.message || `Cloudinary delete failed (${response.status}).`)
  }
  if (data.result !== 'ok' && data.result !== 'not found') {
    throw new Error(`Unexpected Cloudinary delete response: ${JSON.stringify(data.result)}`)
  }
  return data.result
}
