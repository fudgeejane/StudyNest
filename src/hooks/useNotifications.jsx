import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import {
  deleteNotification,
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '@/services/notifications'
import { getErrorMessage } from '@/lib/utils'

const NotificationsContext = createContext(null)

/** Shared notifications for the signed-in user so the navbar badge stays in sync. */
export function NotificationsProvider({ children }) {
  const { user } = useAuth()
  const [notifications, setNotifications] = useState([])
  const [loading, setLoading] = useState(Boolean(user))
  const [error, setError] = useState('')

  const reload = useCallback(async () => {
    if (!user) return
    setLoading(true)
    try {
      setNotifications(await fetchNotifications())
      setError('')
    } catch (err) {
      setError(getErrorMessage(err, 'We couldn’t load your notifications.'))
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    if (!user) {
      setNotifications([])
      setLoading(false)
      return
    }
    reload()
  }, [user, reload])

  const unreadCount = useMemo(
    () => notifications.filter((item) => !item.isRead).length,
    [notifications],
  )

  const markRead = useCallback(async (id) => {
    let alreadyRead = false
    setNotifications((current) =>
      current.map((item) => {
        if (item.id !== id) return item
        alreadyRead = item.isRead
        return { ...item, isRead: true }
      }),
    )
    if (alreadyRead) return
    try {
      await markNotificationRead(id)
    } catch (err) {
      setNotifications((current) =>
        current.map((item) => (item.id === id ? { ...item, isRead: false } : item)),
      )
      throw err
    }
  }, [])

  const markAllRead = useCallback(async () => {
    const previous = notifications
    setNotifications((current) => current.map((item) => ({ ...item, isRead: true })))
    try {
      await markAllNotificationsRead()
    } catch (err) {
      setNotifications(previous)
      throw err
    }
  }, [notifications])

  const remove = useCallback(async (id) => {
    const previous = notifications
    setNotifications((current) => current.filter((item) => item.id !== id))
    try {
      await deleteNotification(id)
    } catch (err) {
      setNotifications(previous)
      throw err
    }
  }, [notifications])

  const value = useMemo(
    () => ({
      notifications,
      unreadCount,
      loading,
      error,
      reload,
      markRead,
      markAllRead,
      remove,
    }),
    [notifications, unreadCount, loading, error, reload, markRead, markAllRead, remove],
  )

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>
}

export function useNotifications() {
  const context = useContext(NotificationsContext)
  if (!context) {
    throw new Error('useNotifications must be used inside a NotificationsProvider')
  }
  return context
}
