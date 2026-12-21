import './lib/env.js'
import { readFileSync } from 'node:fs'
import { FieldValue } from 'firebase-admin/firestore'
import { getAdminDb } from './lib/firebaseAdmin.js'

const cloud = process.env.CLOUDINARY_CLOUD_NAME
const preset = 'studynest_notes'
const temp = process.env.TEMP
const files = [
  { name: 'viewer-test.pdf', ext: 'pdf' },
  { name: 'viewer-test.txt', ext: 'txt' },
]
const created = []

for (const file of files) {
  const publicId = `notes/viewer-test/${Date.now()}-${file.name}`
  const form = new FormData()
  form.append('file', new Blob([readFileSync(`${temp}/${file.name}`)]), file.name)
  form.append('upload_preset', preset)
  form.append('public_id', publicId)
  form.append('filename_override', file.name)
  const response = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/raw/upload`, { method: 'POST', body: form })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    console.log('UPLOAD_FAILED', file.ext, data?.error?.message)
    continue
  }
  const ref = await getAdminDb().collection('notes').add({
    title: `Viewer test ${file.ext}`,
    description: 'Temporary note used to verify the in-app file viewer.',
    subject: 'Other',
    category: 'Other',
    fileURL: data.secure_url,
    fileName: file.name,
    fileSize: data.bytes,
    fileType: file.ext === 'pdf' ? 'application/pdf' : 'text/plain',
    storagePath: publicId,
    uploaderId: 'viewer-test',
    uploaderName: 'Viewer Test',
    uploaderPhotoURL: '',
    downloads: 0,
    status: 'approved',
    createdAt: FieldValue.serverTimestamp(),
  })
  created.push({ id: ref.id, ext: file.ext, publicId })
  console.log('CREATED', file.ext, ref.id)
}
console.log('JSON:', JSON.stringify(created))
