import './lib/env.js'
import app from './app.js'
import { getAdminInitError, isAdminReady } from './lib/firebaseAdmin.js'
import { isMailReady } from './lib/mailer.js'
import { isCloudinaryReady } from './lib/cloudinary.js'
import { isJwtReady } from './lib/tokens.js'

const PORT = Number(process.env.PORT) || 5050

app.listen(PORT, () => {
  console.log('')
  console.log(`StudyNest API is running on http://localhost:${PORT}`)
  console.log(`  Health check  : http://localhost:${PORT}/api/health`)
  console.log(
    `  Email (SMTP)  : ${isMailReady() ? 'configured' : 'NOT configured — add SMTP settings to server/.env'}`,
  )
  console.log(
    `  Firebase Admin: ${isAdminReady() ? 'configured' : 'NOT configured — add service account credentials to server/.env'}`,
  )
  console.log(
    `  Cloudinary    : ${isCloudinaryReady() ? 'configured' : 'NOT configured — add Cloudinary settings to server/.env'}`,
  )
  console.log(
    `  JWT auth      : ${isJwtReady() ? 'configured' : 'NOT configured — add JWT_SECRET to server/.env'}`,
  )
  if (getAdminInitError()) {
    console.log(`  Firebase Admin error: ${getAdminInitError().message}`)
  }
  console.log('')
})
