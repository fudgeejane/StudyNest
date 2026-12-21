import nodemailer from 'nodemailer'

/**
 * Nodemailer transport + email templates.
 * SMTP credentials are read from environment variables and never leave the server.
 */

const BRAND_COLOR = '#FACC15'
const BRAND_INK = '#A16207'

function getSmtpConfig() {
  const port = Number(process.env.SMTP_PORT || 587)
  return {
    host: (process.env.SMTP_HOST || '').trim(),
    port,
    secure: process.env.SMTP_SECURE === 'true' || port === 465,
    user: (process.env.SMTP_USER || '').trim(),
    pass: process.env.SMTP_PASS || '',
    from: (process.env.MAIL_FROM || process.env.SMTP_USER || '').trim(),
  }
}

/** SMTP is usable once a host and a sender address are configured. */
export function isMailReady() {
  const config = getSmtpConfig()
  return Boolean(config.host && config.from)
}

let transporter = null
let transporterSignature = ''

function getTransporter() {
  const config = getSmtpConfig()
  const signature = [config.host, config.port, config.secure, config.user, config.pass].join('|')

  if (!transporter || transporterSignature !== signature) {
    transporter = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure,
      // Local test servers such as Mailpit don't need authentication.
      ...(config.user && config.pass ? { auth: { user: config.user, pass: config.pass } } : {}),
    })
    transporterSignature = signature
  }

  return transporter
}

async function sendMail({ to, subject, html, text }) {
  const config = getSmtpConfig()
  const info = await getTransporter().sendMail({ from: config.from, to, subject, html, text })
  return info.messageId
}

/** The public site URL, used for links inside emails. */
function clientUrl() {
  const first = (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',')[0]
  return first.trim().replace(/\/$/, '')
}

export function escapeHtml(value = '') {
  return String(value).replace(
    /[&<>"']/g,
    (character) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character],
  )
}

function firstNameOf(name) {
  const clean = String(name || '').trim()
  if (!clean) return 'there'
  return clean.split(/\s+/)[0]
}

function formatNow() {
  return `${new Intl.DateTimeFormat('en', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'UTC',
  }).format(new Date())} UTC`
}

/** Shared responsive email shell with StudyNest branding. */
function layout({ preheader = '', heading, bodyHtml, cta, secondaryCta }) {
  const year = new Date().getFullYear()

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(heading)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f5f5f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#000000;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader)}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f5f5f5;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background-color:#ffffff;border:1px solid #e5e5e5;border-radius:18px;overflow:hidden;">
            <tr>
              <td style="padding:28px 32px 0 32px;">
                <table role="presentation" cellpadding="0" cellspacing="0">
                  <tr>
                    <td style="width:36px;height:36px;background-color:${BRAND_COLOR};border-radius:10px;text-align:center;vertical-align:middle;color:#000000;font-size:18px;line-height:36px;">&#127891;</td>
                    <td style="padding-left:10px;font-size:20px;font-weight:800;letter-spacing:-0.3px;color:#000000;">StudyNest</td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:28px 32px 8px 32px;">
                <h1 style="margin:0 0 14px 0;font-size:24px;line-height:1.25;font-weight:800;color:#000000;">${escapeHtml(heading)}</h1>
                <div style="font-size:15px;line-height:1.65;color:#404040;">${bodyHtml}</div>
              </td>
            </tr>
            ${
              cta
                ? `<tr>
              <td style="padding:14px 32px 8px 32px;">
                <a href="${escapeHtml(cta.url)}" style="display:inline-block;background-color:${BRAND_COLOR};color:#000000;text-decoration:none;font-weight:700;font-size:15px;padding:13px 24px;border-radius:10px;">${escapeHtml(cta.label)}</a>${
                  secondaryCta
                    ? `<a href="${escapeHtml(secondaryCta.url)}" style="display:inline-block;color:${BRAND_INK};text-decoration:none;font-weight:700;font-size:15px;padding:13px 12px 13px 20px;">${escapeHtml(secondaryCta.label)}</a>`
                    : ''
                }
              </td>
            </tr>`
                : ''
            }
            <tr>
              <td style="padding:24px 32px 28px 32px;">
                <div style="border-top:1px solid #eeeeee;padding-top:18px;font-size:12px;line-height:1.6;color:#737373;">
                  You’re receiving this email because you have an account on StudyNest.<br />
                  © ${year} StudyNest · Share notes. Study smarter.
                </div>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`
}

/* ───────────────────────── Welcome email ───────────────────────── */

export async function sendWelcomeEmail({ to, name }) {
  const firstName = firstNameOf(name)
  const homeUrl = `${clientUrl()}/home`
  const uploadUrl = `${clientUrl()}/upload`
  const subject = `Welcome to StudyNest, ${firstName}! 🎓`

  const bodyHtml = `
    <p style="margin:0 0 12px 0;">Hi ${escapeHtml(firstName)},</p>
    <p style="margin:0 0 12px 0;">Your StudyNest account is ready. You’ve joined a library of lecture notes, reviewers, and study guides shared by students, for students.</p>
    <p style="margin:0 0 6px 0;font-weight:700;color:#000000;">Here’s how to get started:</p>
    <ul style="margin:0 0 14px 0;padding-left:20px;">
      <li style="margin-bottom:6px;"><strong>Browse the library</strong> — search by title, or filter by subject and category.</li>
      <li style="margin-bottom:6px;"><strong>Upload your notes</strong> — share PDFs, slides, and documents up to 15 MB.</li>
      <li style="margin-bottom:6px;"><strong>Download anytime</strong> — save reviewers for your next exam and manage everything from your dashboard.</li>
    </ul>
    <p style="margin:0 0 12px 0;">If you ever get stuck, reply to this email — a real person will read it.</p>
    <p style="margin:0;">Happy studying!<br /><strong>The StudyNest team</strong></p>`

  const text = `Hi ${firstName},

Your StudyNest account is ready. You've joined a library of lecture notes, reviewers, and study guides shared by students, for students.

Here's how to get started:
- Browse the library: search by title, or filter by subject and category.
- Upload your notes: share PDFs, slides, and documents up to 15 MB.
- Download anytime: save reviewers for your next exam and manage everything from your dashboard.

Browse notes: ${homeUrl}
Upload a note: ${uploadUrl}

Happy studying!
The StudyNest team`

  return sendMail({
    to,
    subject,
    html: layout({
      preheader: 'Your StudyNest account is ready — here’s how to get started.',
      heading: `Welcome to StudyNest, ${firstName}!`,
      bodyHtml,
      cta: { label: 'Explore notes', url: homeUrl },
      secondaryCta: { label: 'Upload a note', url: uploadUrl },
    }),
    text,
  })
}

/* ─────────────────── Note approved (moderation) ─────────────────── */

export async function sendNoteApprovedEmail({ to, name, noteTitle, noteId }) {
  const firstName = firstNameOf(name)
  const noteUrl = `${clientUrl()}/notes/${encodeURIComponent(noteId)}`
  const subject = `Your note “${noteTitle}” is now live on StudyNest`

  const bodyHtml = `
    <p style="margin:0 0 12px 0;">Hi ${escapeHtml(firstName)},</p>
    <p style="margin:0 0 12px 0;">Good news! Your note <strong>“${escapeHtml(noteTitle)}”</strong> passed review and is now visible to everyone in the StudyNest library.</p>
    <p style="margin:0 0 14px 0;">Classmates can now discover and download it. You can keep track of downloads and edit the details anytime from your dashboard.</p>
    <p style="margin:0;">Thanks for sharing,<br /><strong>The StudyNest team</strong></p>`

  const text = `Hi ${firstName},

Good news! Your note "${noteTitle}" passed review and is now visible to everyone in the StudyNest library.

Classmates can now discover and download it. You can keep track of downloads and edit the details anytime from your dashboard.

View your note: ${noteUrl}

Thanks for sharing!
The StudyNest team`

  return sendMail({
    to,
    subject,
    html: layout({
      preheader: `“${noteTitle}” is now live in the library.`,
      heading: 'Your note was approved 🎉',
      bodyHtml,
      cta: { label: 'View your note', url: noteUrl },
    }),
    text,
  })
}

/* ───────────────────── Account update emails ───────────────────── */

const ACCOUNT_UPDATES = {
  'profile-updated': {
    subject: 'Your StudyNest profile was updated',
    preheader: 'Your profile information was changed.',
    heading: 'Your profile was updated',
    intro: 'The profile information on your StudyNest account was just changed.',
    detail:
      'This can include your display name, profile photo, or bio. The new details now appear on the notes you’ve shared.',
    reminder:
      'If you didn’t make this change, reset your password right away and review your account.',
    textDetail:
      'This can include your display name, profile photo, or bio. The new details now appear on the notes you have shared.',
    ctaLabel: 'Review your profile',
  },
  'password-reset': {
    subject: 'Password reset requested for your StudyNest account',
    preheader: 'A password reset was requested for your account.',
    heading: 'Password reset requested',
    intro: 'We sent a password reset link to this email address for your StudyNest account.',
    detail:
      'If you requested it, open the separate password reset email and follow the link to choose a new password. For your security, the link expires after a short while.',
    reminder:
      'If you didn’t request this, you can ignore this message — your password won’t change. If you’re unsure, reset your password and review your account.',
    textDetail:
      'If you requested it, open the separate password reset email and follow the link to choose a new password. For your security, the link expires after a short while.',
    ctaLabel: 'Go to StudyNest',
  },
}

export const ACCOUNT_UPDATE_TYPES = Object.keys(ACCOUNT_UPDATES)

export async function sendAccountUpdateEmail({ to, name, updateType }) {
  const template = ACCOUNT_UPDATES[updateType]
  if (!template) throw new Error(`Unsupported account update type: ${updateType}`)

  const firstName = firstNameOf(name)
  const when = formatNow()
  const actionUrl = `${clientUrl()}/${updateType === 'profile-updated' ? 'profile' : 'login'}`

  const bodyHtml = `
    <p style="margin:0 0 12px 0;">Hi ${escapeHtml(firstName)},</p>
    <p style="margin:0 0 12px 0;">${escapeHtml(template.intro)}</p>
    <p style="margin:0 0 12px 0;">${escapeHtml(template.detail)}</p>
    <p style="margin:0 0 12px 0;padding:10px 14px;background-color:#f5f5f5;border-radius:10px;font-size:13px;color:#404040;">
      <strong>When:</strong> ${escapeHtml(when)}<br />
      <strong>Account:</strong> ${escapeHtml(to)}
    </p>
    <p style="margin:0;">${escapeHtml(template.reminder)}</p>`

  const text = `Hi ${firstName},

${template.intro}

${template.textDetail}

When: ${when}
Account: ${to}

${template.reminder}

${actionUrl}

The StudyNest team`

  return sendMail({
    to,
    subject: template.subject,
    html: layout({
      preheader: template.preheader,
      heading: template.heading,
      bodyHtml,
      cta: { label: template.ctaLabel, url: actionUrl },
    }),
    text,
  })
}

/* ─────────────────── One-time verification / reset codes ─────────────────── */

/** Large, high-contrast code block shared by verification and reset emails. */
function codeBlock(code) {
  return `<div style="margin:18px 0;padding:16px;background-color:#f5f5f5;border:1px solid #e5e5e5;border-radius:10px;text-align:center;">
    <div style="font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#737373;">Your 6-digit code</div>
    <div style="margin-top:8px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:32px;font-weight:800;letter-spacing:0.18em;color:#000000;">${escapeHtml(code)}</div>
  </div>`
}

export async function sendVerificationEmail({ to, name, code }) {
  const firstName = firstNameOf(name)
  const verifyUrl = `${clientUrl()}/verify-email?email=${encodeURIComponent(to)}`
  const subject = 'Verify your StudyNest email'

  const bodyHtml = `
    <p style="margin:0 0 12px 0;">Hi ${escapeHtml(firstName)},</p>
    <p style="margin:0 0 12px 0;">Thanks for signing up! Enter the code below on StudyNest to verify your email address and activate your account.</p>
    ${codeBlock(code)}
    <p style="margin:0 0 8px 0;">The code expires in 10 minutes. If you didn’t create this account, you can safely ignore this email.</p>`

  const text = `Hi ${firstName},

Thanks for signing up! Enter this code on StudyNest to verify your email address:

  ${code}

The code expires in 10 minutes. If you didn't create this account, you can safely ignore this email.

Verify your email: ${verifyUrl}

The StudyNest team`

  return sendMail({
    to,
    subject,
    html: layout({
      preheader: 'Your StudyNest verification code is inside.',
      heading: 'Verify your email',
      bodyHtml,
      cta: { label: 'Verify email', url: verifyUrl },
    }),
    text,
  })
}

export async function sendPasswordResetCodeEmail({ to, name, code }) {
  const firstName = firstNameOf(name)
  const resetUrl = `${clientUrl()}/reset-password?email=${encodeURIComponent(to)}`
  const subject = 'Reset your StudyNest password'

  const bodyHtml = `
    <p style="margin:0 0 12px 0;">Hi ${escapeHtml(firstName)},</p>
    <p style="margin:0 0 12px 0;">We received a request to reset your password. Enter the code below on StudyNest to choose a new one.</p>
    ${codeBlock(code)}
    <p style="margin:0 0 8px 0;">The code expires in 10 minutes. If you didn’t request a reset, ignore this email — your password won’t change.</p>`

  const text = `Hi ${firstName},

We received a request to reset your password. Enter this code on StudyNest:

  ${code}

The code expires in 10 minutes. If you didn't request a reset, ignore this email.

Reset your password: ${resetUrl}

The StudyNest team`

  return sendMail({
    to,
    subject,
    html: layout({
      preheader: 'Your StudyNest password reset code is inside.',
      heading: 'Reset your password',
      bodyHtml,
      cta: { label: 'Choose a new password', url: resetUrl },
    }),
    text,
  })
}
