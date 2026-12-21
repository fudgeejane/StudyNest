import './lib/env.js'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import { rateLimit } from 'express-rate-limit'
import authRouter from './routes/auth.js'
import emailRouter from './routes/email.js'
import filesRouter from './routes/files.js'
import notesRouter from './routes/notes.js'
import notificationsRouter from './routes/notifications.js'
import usersRouter from './routes/users.js'
import { isMailReady } from './lib/mailer.js'
import { isAdminReady } from './lib/firebaseAdmin.js'
import { isCloudinaryReady } from './lib/cloudinary.js'
import { isJwtReady } from './lib/tokens.js'

const app = express()

app.disable('x-powered-by')
// Trust the first proxy (Render, Railway, Fly.io, Nginx...) so rate limiting sees real IPs.
app.set('trust proxy', 1)
app.use(helmet())

const allowedOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim().replace(/\/$/, ''))
  .filter(Boolean)

const isLocalDevelopmentOrigin = (origin) =>
  process.env.NODE_ENV !== 'production' && /^http:\/\/localhost(?::\d+)?$/i.test(origin)

app.use(
  cors({
    origin(origin, callback) {
      // Allow requests without an Origin header (curl, server-to-server health checks).
      // Vite may choose another localhost port when its default port is occupied.
      if (!origin || allowedOrigins.includes(origin) || isLocalDevelopmentOrigin(origin)) {
        return callback(null, true)
      }
      return callback(new Error('Not allowed by CORS'))
    },
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-admin-key'],
    credentials: true,
  }),
)

// Small JSON limit — every endpoint only expects tiny payloads.
app.use(express.json({ limit: '10kb' }))

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 200,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many requests. Please wait a few minutes and try again.' },
})
app.use('/api', apiLimiter)

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    service: 'studynest-api',
    mailConfigured: isMailReady(),
    firebaseAdminConfigured: isAdminReady(),
    cloudinaryConfigured: isCloudinaryReady(),
    jwtConfigured: isJwtReady(),
  })
})

app.use('/api/auth', authRouter)
app.use('/api/email', emailRouter)
app.use('/api/files', filesRouter)
app.use('/api/notes', notesRouter)
app.use('/api/notifications', notificationsRouter)
app.use('/api/users', usersRouter)

// Unknown API routes return JSON instead of an HTML error page.
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API route not found.' })
})

// Central error handler (CORS failures, bad JSON, oversized bodies, unexpected errors).
// eslint-disable-next-line no-unused-vars
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error)
  if (error.message === 'Not allowed by CORS') {
    return res.status(403).json({ error: 'This origin is not allowed to call the API.' })
  }
  if (error.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request body is too large.' })
  }
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Request body must be valid JSON.' })
  }
  console.error('[server error]', error)
  return res.status(500).json({ error: 'Unexpected server error.' })
})

export default app
