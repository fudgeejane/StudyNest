# StudyNest 🎓

**Share notes. Study smarter, together.**

StudyNest is a clean, responsive notes-sharing site where students upload, browse, search, and download academic notes. It uses **React + Vite + Tailwind CSS + shadcn/ui-style components + Framer Motion** on the frontend, a small **Express** backend for **JWT authentication**, **Firestore** (via Firebase Admin) for data, **Cloudinary** for files, and **Nodemailer** for all email.

---

## ✨ Features

| Area | What you get |
| --- | --- |
| **Authentication** | Email verification before first login (6-digit code by email), JWT access + rotating refresh tokens, logout, forgot/reset password by code, protected routes |
| **Home / Browse** | Recently uploaded notes, search by title or subject, filter by subject & category, sort by newest / oldest / most downloaded; filters live in the URL |
| **Notes** | Upload PDF, DOC, DOCX, PPT, PPTX, TXT (max 15 MB) to Cloudinary with drag & drop and live progress; preview every file type inside the app (pdf.js, mammoth, pptx-preview, Office viewer for legacy formats), download, edit your own notes, delete your own notes |
| **Dashboard** | Your notes with status badges, upload statistics, quick edit/delete/view actions |
| **Profile** | Edit display name, photo URL, bio, and school details; public profiles show social links and approved shared notes |
| **Notifications** | In-app notifications (welcome, upload, approval, account) with unread count, mark as read / mark all / delete |
| **Email (Nodemailer)** | Verification codes, password-reset codes, welcome email, note-approved email (moderation), account-update emails |
| **UI/UX** | Light & dark mode, responsive layout, Motion animations, startup session-check loading screen, loading skeletons, empty/error states, Sonner toasts, 404 page |
| **Security** | Short-lived JWT access tokens, httpOnly refresh cookies, hashed passwords and one-time codes, rate limits, ownership checks, strict server validation, locked-down Firestore rules |

---

## 🧱 Tech stack

- **Frontend:** React 19, Vite 6, React Router 7, Tailwind CSS 3, Radix UI primitives, Framer Motion, Lucide React, Sonner
- **Auth:** JWT (HS256, `jsonwebtoken`) — access token in memory/sessionStorage, refresh token in an httpOnly cookie
- **Database:** Cloud Firestore, accessed only through the Firebase Admin SDK
- **Storage:** Cloudinary — direct unsigned `raw` uploads from the browser, signed deletes on the backend
- **Email:** Nodemailer (SMTP)
- **Backend:** Node.js, Express 5, Helmet, CORS allowlist, express-rate-limit, bcryptjs, dotenv

---

## 📁 Project structure

```
StudyNest/
├── index.html / vite.config.js / tailwind.config.js
├── firebase.json               # Hosting + Firestore rules config
├── firestore.rules             # Deny-all client rules (API uses Admin SDK)
├── .env.example                # Frontend environment template
├── src/
│   ├── config/cloudinary.js    # Cloud name + unsigned upload preset
│   ├── context/AuthContext.jsx # JWT session state + auth actions
│   ├── services/api.js         # REST client, token refresh, all endpoints
│   ├── services/{notes,notifications,users,storage}.js
│   ├── hooks/                  # useBrowseNotes, useNotifications, useDebounce
│   ├── components/             # ui/, common/, layout/, notes/
│   └── pages/                  # Landing, Login, Register, VerifyEmail,
│                               # ForgotPassword, ResetPassword, Home, Upload,
│                               # NoteDetails, Dashboard, Profile, Notifications, NotFound
└── server/
    ├── index.js / app.js       # Server + middleware, CORS, rate limits
    ├── routes/
    │   ├── auth.js             # register, verify, login, refresh, logout, reset
    │   ├── notes.js            # notes CRUD + download counter
    │   ├── notifications.js    # in-app notifications
    │   ├── users.js            # profile
    │   ├── email.js            # welcome / account-update / note-approved
    │   └── files.js            # signed Cloudinary delete
    ├── lib/
    │   ├── tokens.js           # JWT signing/verification + random secret
    │   ├── auth.js             # requireAuth (access token) + requireAdmin
    │   ├── cloudinary.js       # signed destroy of raw assets
    │   ├── users.js            # Firestore user helpers + public serialization
    │   ├── validation.js       # shared server-side validation
    │   └── mailer.js           # Nodemailer transport + HTML/text templates
    └── .env.example            # Backend environment template (all secrets here)
```

---

## 🚀 Getting started

### 1. Prerequisites

- Node.js 22.12+ and npm
- A Firebase project with **Cloud Firestore** and a service account
- A Cloudinary account (free plan is enough)
- An SMTP account for sending email (Gmail App Password, Brevo, Mailgun, Resend SMTP, Mailpit…)

### 2. Install dependencies

```bash
npm install
npm --prefix server install
```

### 3. Firebase

1. Create a Firebase project and **Cloud Firestore** database (production mode is fine).
2. **Project settings → Service accounts → Generate new private key** — these values go in `server/.env`.
3. Deploy the rules (or paste `firestore.rules` into the Firestore Rules tab). The rules deny all browser access because the API uses the Admin SDK:

   ```bash
   firebase deploy --only firestore:rules
   ```

> Firebase Auth and Firebase Storage are **not** used. Accounts are JWT-based and files live in Cloudinary.

### 4. Cloudinary

1. Console → Dashboard: copy your **Cloud name**.
2. **Settings → Upload → Upload presets → Add two unsigned upload presets**:
   - **Preset name:** e.g. `studynest_notes` (must match `VITE_CLOUDINARY_UPLOAD_PRESET`)
   - **Signing mode:** **Unsigned** (browser uploads directly)
   - **Allowed formats:** `pdf, doc, docx, ppt, pptx, txt`
   - Keep **Disallow public ID** OFF and don't set a folder / public ID prefix — the app stores files as `notes/{uid}/{timestamp}-{slug}.{ext}`.
   - Add a separate profile-photo preset (set its name as `VITE_CLOUDINARY_PROFILE_UPLOAD_PRESET`) with allowed formats `jpg, png, webp`; keep **Disallow public ID** OFF and don't set a folder / public ID prefix.
3. Dashboard → Product Environment Credentials: copy **API key** and **API secret** into `server/.env` only.

### 5. Environment

**Frontend — `.env`** (copy from `.env.example`):

```env
VITE_API_URL=http://localhost:5050
VITE_CLOUDINARY_CLOUD_NAME=your-cloud-name
VITE_CLOUDINARY_UPLOAD_PRESET=studynest_notes
VITE_CLOUDINARY_PROFILE_UPLOAD_PRESET=studynest_profile_photos
VITE_MODERATION_ENABLED=false
```

**Backend — `server/.env`** (copy from `server/.env.example`). A random `JWT_SECRET` is generated into `server/.env` on first setup; if you need a new one:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

```env
PORT=5050
CLIENT_ORIGIN=http://localhost:5173

JWT_SECRET=<long-random-secret>
JWT_ACCESS_TTL=15m
JWT_REFRESH_TTL=15d

FIREBASE_PROJECT_ID=...
FIREBASE_CLIENT_EMAIL=...
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"

SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your.email@gmail.com
SMTP_PASS=your_16_character_app_password
MAIL_FROM="StudyNest <your.email@gmail.com>"

CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=...
CLOUDINARY_API_SECRET=...

ADMIN_API_KEY=some-long-random-string-at-least-16-chars
```

Notes:

- `JWT_SECRET` must be at least 32 characters. Changing it invalidates all active sessions.
- `FIREBASE_PRIVATE_KEY` keeps `\n` sequences on one line (inside quotes). Alternatively paste the whole service-account JSON into `FIREBASE_SERVICE_ACCOUNT_JSON`.
- For Gmail, use a 16-character **App Password**, not your normal password.
- The API needs both Firebase Admin and SMTP to register/verify/login users; without them auth endpoints return 503.

### 6. Run the app

```bash
npm run dev
```

Frontend → <http://localhost:5173>, API → <http://localhost:5050> (`/api/health` reports which services are configured). This starts both servers. To run them in separate terminals, use `npm run dev:web` and `npm run server`.

### 7. Deploy everything on Vercel

The Vite frontend is a static site, and `api/[...path].js` runs the Express API as a Vercel Function. Deploy both from the repository root in one Vercel project.

1. Push the repository to GitHub and import it in Vercel. Use the repository root, the **Vite** framework preset, build command `npm run build`, and output directory `dist`.
2. In Vercel project settings, add the variables from `.env.example` and `server/.env.example`. Add `VITE_CLOUDINARY_*` variables for the browser and the Firebase, SMTP, JWT, and Cloudinary secret variables for the API. Do not prefix secrets with `VITE_`.
3. Set `CLIENT_ORIGIN` to the exact production URL Vercel gives the site, such as `https://studynest.vercel.app`. Do not set `PORT`; Vercel manages it.
4. Save the variables and redeploy. Production uses the same Vercel domain for the site and `/api`, so `VITE_API_URL` can be left unset.
5. Check `https://your-site.vercel.app/api/health`. The mail, Firebase Admin, Cloudinary, and JWT checks should all be `true`.

Vercel environment variables are not copied from local `.env` files. Add them in the Vercel dashboard and never commit the files. Firestore rules and indexes are deployed separately with Firebase CLI.

---

## 🔐 Authentication flow

1. **Register** — `POST /api/auth/register` stores the user with a bcrypt password hash and `emailVerified: false`, then emails a 6-digit verification code.
2. **Verify** — `POST /api/auth/verify-email { email, code }` marks the account verified, creates a welcome notification, sends a welcome email, and starts a session.
3. **Login** — `POST /api/auth/login` refuses unverified accounts (`403 EMAIL_NOT_VERIFIED`) and returns an access token; the refresh token is set as an httpOnly cookie.
4. **Access token** — sent as `Authorization: Bearer …` with every protected request; expires after 15 minutes.
5. **Refresh** — `POST /api/auth/refresh` uses the cookie to rotate both tokens. The frontend does this automatically on a 401.
6. **Logout / password change** — revokes the stored refresh token and clears the cookie.
7. **Forgot password** — `POST /api/auth/forgot-password` emails a reset code; `POST /api/auth/reset-password` sets a new password and revokes sessions.

Access tokens are JWTs signed with `JWT_SECRET`; refresh tokens are also JWTs, but only their SHA-256 hashes are stored in Firestore, so they can be revoked.

---

## 📡 API

All endpoints accept JSON. Base URL defaults to `http://localhost:5050`.

| Method | Endpoint | Auth | Body | What it does |
| --- | --- | --- | --- | --- |
| `GET` | `/api/health` | – | – | Reports SMTP / Firebase Admin / Cloudinary / JWT configuration |
| `POST` | `/api/auth/register` | – | `{ displayName, email, password }` | Create account + email verification code |
| `POST` | `/api/auth/verify-email` | – | `{ email, code }` | Verify code → start session |
| `POST` | `/api/auth/resend-verification` | – | `{ email }` | Email a fresh code |
| `POST` | `/api/auth/login` | – | `{ email, password }` | Start session (verified accounts only) |
| `POST` | `/api/auth/refresh` | cookie | – | Rotate access + refresh tokens |
| `POST` | `/api/auth/logout` | cookie | – | Revoke refresh token |
| `GET` | `/api/auth/me` | access token | – | Current user profile |
| `POST` | `/api/auth/forgot-password` | – | `{ email }` | Email a password-reset code |
| `POST` | `/api/auth/reset-password` | – | `{ email, code, password }` | Set a new password |
| `POST` | `/api/auth/send-password-reset` | access token | – | Reset code + security email for signed-in user |
| `POST` | `/api/auth/change-password` | access token | `{ currentPassword, newPassword }` | Change password |
| `GET` | `/api/notes` | – | `?limit=` | Public notes (newest first) |
| `GET` | `/api/notes/count` | – | – | Total note count |
| `GET` | `/api/notes/mine` | access token | – | Your notes |
| `GET` | `/api/notes/:id` | – | – | One note |
| `POST` | `/api/notes/:id/view` | access token | – | Count one view per authenticated account |
| `POST` | `/api/notes` | access token | note fields | Create note + upload notification |
| `PATCH` | `/api/notes/:id` | access token (owner) | metadata | Edit note details |
| `DELETE` | `/api/notes/:id` | access token (owner) | – | Delete note + its Cloudinary file |
| `POST` | `/api/notes/:id/download` | – | – | Increment download counter |
| `GET` / `POST` / `PATCH` / `DELETE` | `/api/notifications` | access token | notification fields | In-app notifications |
| `GET` / `PATCH` | `/api/users/me` | access token | profile fields | Read / edit profile |
| `POST` | `/api/files/delete` | access token | `{ publicId }` | Signed Cloudinary delete (own folder only) |
| `POST` | `/api/email/welcome` | access token | – | Resend welcome email |
| `POST` | `/api/email/account-update` | access token | `{ updateType }` | Account-security email |
| `POST` | `/api/email/note-approved` | `x-admin-key` | `{ noteId }` | Approve a pending note + email uploader |

### Optional moderation

1. Set `VITE_MODERATION_ENABLED=true` in the frontend `.env` and restart.
2. New notes are stored with `status: "pending"` and hidden from public browse.
3. Approve via:

   ```bash
   curl -X POST http://localhost:5050/api/email/note-approved \
     -H "Content-Type: application/json" \
     -H "x-admin-key: YOUR_ADMIN_API_KEY" \
     -d "{\"noteId\":\"FIRESTORE_NOTE_ID\"}"
   ```

---

## 🗄️ Firestore data model

**users/{uid}** — `uid`, `displayName`, `email`, `passwordHash` (bcrypt), `emailVerified`, `authProvider` (`jwt`), `emailVerifiedAt`, `lastLoginAt`, `lastSeenAt`, `verificationCodeHash`, `verificationExpiresAt`, `verificationAttempts`, `resetCodeHash`, `resetExpiresAt`, `resetAttempts`, `refreshTokenHash`, `refreshTokenExpiresAt`, `photoURL`, `bio`, `createdAt`. The document is created at registration and **upserted on every successful verification/login/refresh**, so an authenticated user is always present in Firestore; if the document is missing it is recreated automatically. Only safe fields are sent to the browser.

**notes/{noteId}** — `title`, `description`, `subject`, `category`, `fileURL` (Cloudinary secure URL), `fileName`, `fileSize`, `fileType`, `storagePath` (Cloudinary public ID), `uploaderId`, `uploaderName`, `uploaderPhotoURL`, `downloads`, `status`, `createdAt`.

**notifications/{notificationId}** — `userId`, `title`, `message`, `type`, `isRead`, `createdAt`.

**File storage:** raw assets at `notes/{uid}/{timestamp}-{slug}.{ext}`; public secure URLs for downloads (`fl_attachment` forces a save dialog), signed deletes only through the API.

---

## 🔒 Security summary

- Every protected API route verifies the JWT access token, loads the user from Firestore, and requires `emailVerified`.
- Passwords are bcrypt-hashed; codes are SHA-256 hashed with the email and expire after 10 minutes (max 8 attempts).
- Refresh tokens are JWTs whose hash is stored server-side; only httpOnly cookies carry them, and they rotate on every refresh.
- Owner-only edits/deletes are enforced in the API; the browser cannot read or write Firestore directly (`firestore.rules` denies all client access).
- Uploads use an unsigned Cloudinary preset restricted to document formats; the API secret stays in `server/.env`.
- Helmet, CORS allowlist, rate limits, strict input validation, and HTML-escaped email templates are enabled.
- Keep `SUBJECTS`/`CATEGORIES` in sync between `src/lib/constants.js` and `server/lib/validation.js`.

---

## 📜 Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Frontend and Express API together |
| `npm run dev:web` | Vite frontend only |
| `npm run server` | Express API with auto-reload |
| `npm run dev:all` | Alias for `npm run dev` |
| `npm run build` / `npm run preview` | Production build / preview |
| `npm run server:start` | Express API without reload |

---

## 🛠️ Troubleshooting

| Problem | Fix |
| --- | --- |
| Auth endpoints return 503 | Add Firebase Admin credentials and SMTP settings to `server/.env`; check `/api/health`. |
| “Please verify your email before signing in” | Enter the code emailed at signup on `/verify-email`, or resend it there. |
| “File storage isn't configured” | Add the Cloudinary variables to `.env` and restart the frontend. |
| Cloudinary preset not found / not unsigned | Check the preset name in `.env` and set its signing mode to **Unsigned**. |
| File stored under a different public ID | Turn off **Disallow public ID** and remove preset folder/prefix settings. |
| Deleting a note leaves its file in Cloudinary | Add Cloudinary credentials to `server/.env` and restart the API. |
| CORS error | Add your frontend URL to `CLIENT_ORIGIN` in `server/.env`. |
| Session keeps expiring | Refresh should happen automatically; if cookies are blocked, allow cookies for localhost and check `CLIENT_ORIGIN`. |
| Port in use | Change `PORT` in `server/.env` and `VITE_API_URL` in `.env`. |
| Rollup native binary blocked | `package.json` aliases `rollup` to `@rollup/wasm-node`; builds work without native binaries. |

---

## 🧭 A note on simplicity

There is no Firebase SDK in the browser: the small Express API owns authentication, data, and email, so security rules stay simple and all secrets stay server-side. Browse loads up to 100 recent notes and filters/sorts them in memory (no composite Firestore indexes). File bytes go straight from the browser to Cloudinary with progress events, keeping them off the API server.
