import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { SORT_OPTIONS } from '@/lib/constants'

const STORAGE_KEY = 'studynest-preferences'
const DEFAULT_PREFERENCES = {
  theme: 'light',
  showNotificationBadge: true,
  defaultSort: 'newest',
}

const ThemeContext = createContext(null)

function readPreferences() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '{}')
    return {
      theme: saved.theme === 'dark' ? 'dark' : 'light',
      showNotificationBadge:
        typeof saved.showNotificationBadge === 'boolean'
          ? saved.showNotificationBadge
          : DEFAULT_PREFERENCES.showNotificationBadge,
      defaultSort: SORT_OPTIONS.some((option) => option.value === saved.defaultSort)
        ? saved.defaultSort
        : DEFAULT_PREFERENCES.defaultSort,
    }
  } catch {
    return DEFAULT_PREFERENCES
  }
}

export function ThemeProvider({ children }) {
  const [preferences, setPreferences] = useState(readPreferences)
  const [persistenceError, setPersistenceError] = useState('')

  useEffect(() => {
    document.documentElement.classList.toggle('dark', preferences.theme === 'dark')
    document.documentElement.style.colorScheme = preferences.theme
  }, [preferences.theme])

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences))
      setPersistenceError('')
    } catch {
      setPersistenceError('Preferences could not be saved in this browser.')
    }
  }, [preferences])

  const updatePreference = useCallback((key, value) => {
    setPreferences((current) => ({ ...current, [key]: value }))
  }, [])

  const value = useMemo(
    () => ({
      ...preferences,
      persistenceError,
      updatePreference,
      setTheme: (theme) => updatePreference('theme', theme),
    }),
    [preferences, persistenceError, updatePreference],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const context = useContext(ThemeContext)
  if (!context) throw new Error('useTheme must be used inside ThemeProvider')
  return { theme: context.theme, setTheme: context.setTheme }
}

export function usePreferences() {
  const context = useContext(ThemeContext)
  if (!context) throw new Error('usePreferences must be used inside ThemeProvider')
  return context
}
