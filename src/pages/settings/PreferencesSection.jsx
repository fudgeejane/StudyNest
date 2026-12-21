import { Bell, BookOpen, Moon, Sun } from 'lucide-react'
import { SORT_OPTIONS } from '@/lib/constants'
import { usePreferences } from '@/context/ThemeContext'

const FIELD_CLASS =
  'mt-2 flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

export default function PreferencesSection() {
  const {
    theme,
    showNotificationBadge,
    defaultSort,
    persistenceError,
    updatePreference,
  } = usePreferences()

  return (
    <section className="space-y-4">
      {persistenceError ? (
        <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {persistenceError}
        </p>
      ) : null}

      <div className="settings-card !space-y-0 divide-y divide-border">
        <div className="flex flex-col gap-3 py-4 first:pt-0 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 gap-3">
            {theme === 'dark' ? <Moon className="mt-0.5 h-5 w-5 shrink-0 text-primary-ink" /> : <Sun className="mt-0.5 h-5 w-5 shrink-0 text-primary-ink" />}
            <div>
              <label htmlFor="preference-theme" className="text-sm font-semibold text-foreground">Appearance</label>
              <p className="mt-1 text-sm leading-5 text-muted-foreground">
                Choose a light or dark color theme.
              </p>
            </div>
          </div>
          <select
            id="preference-theme"
            className={`${FIELD_CLASS} mt-0 sm:w-44`}
            value={theme}
            onChange={(event) => updatePreference('theme', event.target.value)}
          >
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </div>

        <div className="flex items-start gap-3 py-4">
          <Bell className="mt-0.5 h-5 w-5 shrink-0 text-primary-ink" />
          <div className="min-w-0 flex-1">
            <label htmlFor="preference-notification-badge" className="text-sm font-semibold text-foreground">
              Unread notification badge
            </label>
            <p className="mt-1 text-sm leading-5 text-muted-foreground">
              Show the unread count beside Notifications in the navigation. Your notifications remain available on the Notifications page.
            </p>
          </div>
          <input
            id="preference-notification-badge"
            type="checkbox"
            className="mt-1 h-5 w-5 shrink-0 rounded accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            checked={showNotificationBadge}
            onChange={(event) => updatePreference('showNotificationBadge', event.target.checked)}
          />
        </div>

        <div className="flex flex-col gap-3 py-4 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 gap-3">
            <BookOpen className="mt-0.5 h-5 w-5 shrink-0 text-primary-ink" />
            <div>
              <label htmlFor="preference-default-sort" className="text-sm font-semibold text-foreground">
                Default note order
              </label>
              <p className="mt-1 text-sm leading-5 text-muted-foreground">
                Used when Browse Notes has no sort order selected in its URL.
              </p>
            </div>
          </div>
          <select
            id="preference-default-sort"
            className={`${FIELD_CLASS} mt-0 sm:w-52`}
            value={defaultSort}
            onChange={(event) => updatePreference('defaultSort', event.target.value)}
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">These preferences are saved in this browser.</p>
    </section>
  )
}
