import { Check, Server, Terminal } from 'lucide-react'
import { cn } from '@/lib/utils'

const ENV_VARIABLES = [
  'JWT_SECRET',
  'FIREBASE_PROJECT_ID',
  'FIREBASE_CLIENT_EMAIL',
  'FIREBASE_PRIVATE_KEY',
  'SMTP_HOST',
  'SMTP_USER',
  'SMTP_PASS',
  'CLOUDINARY_CLOUD_NAME',
  'CLOUDINARY_UPLOAD_PRESET',
]

/** Shown when the backend API cannot be reached or is not configured. */
export default function BackendSetupNotice({ className }) {
  return (
    <div
      className={cn(
        'mx-auto w-full max-w-2xl rounded-lg border bg-card p-6 text-left sm:p-8',
        className,
      )}
    >
      <div className="flex items-start gap-4">
        <Server className="mt-1 h-6 w-6 shrink-0 text-primary-ink" strokeWidth={1.75} />
        <div>
          <h2 className="font-display text-xl font-semibold">Connect the backend to get started</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            Accounts, notes, and files are handled by the Express API. Start the frontend and API
            together with{' '}
            <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">npm run dev</code>{' '}
            and make sure the API environment is configured.
          </p>
        </div>
      </div>

      <ol className="mt-6 space-y-4 text-sm">
        <li className="flex gap-3">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center text-xs font-medium text-primary-ink">
            1
          </span>
          <div>
            <p className="font-semibold text-foreground">Configure server/.env</p>
            <p className="text-muted-foreground">
              A random <strong className="font-medium text-foreground">JWT_SECRET</strong> is generated
              for you. Add your Firebase Admin service account, SMTP credentials, and Cloudinary API keys:
            </p>
            <div className="mt-2.5 grid gap-1.5 rounded-lg border bg-muted/40 p-3 font-mono text-xs text-muted-foreground sm:grid-cols-2">
              {ENV_VARIABLES.map((name) => (
                <span key={name} className="flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 shrink-0 text-foreground" />
                  {name}
                </span>
              ))}
            </div>
          </div>
        </li>
        <li className="flex gap-3">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center text-xs font-medium text-primary-ink">
            2
          </span>
          <div>
            <p className="font-semibold text-foreground">Set the frontend variables</p>
            <p className="text-muted-foreground">
              In <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">.env</code>, set{' '}
              <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">VITE_API_URL</code> to
              the API address (default: http://localhost:5050), plus the Cloudinary cloud name and
              unsigned upload preset.
            </p>
          </div>
        </li>
        <li className="flex gap-3">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center text-xs font-medium text-primary-ink">
            3
          </span>
          <div>
            <p className="font-semibold text-foreground">Restart both servers</p>
            <p className="flex flex-wrap items-center gap-1.5 text-muted-foreground">
              Run <code className="inline-flex items-center gap-1 rounded bg-muted px-1.5 py-0.5 font-mono text-xs"><Terminal className="h-3 w-3" />npm run dev</code>{' '}
              and check{' '}
              <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">/api/health</code> — it
              reports which services are configured.
            </p>
          </div>
        </li>
      </ol>
    </div>
  )
}
