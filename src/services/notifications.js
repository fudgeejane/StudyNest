/**
 * Notifications API (JWT + Firestore through the backend).
 * `subscribeToNotifications` keeps the old hook signature but simply loads
 * the list once; the hook now calls `fetchNotifications` directly.
 */
export {
  fetchNotifications,
  createNotification,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotificationRecord as deleteNotification,
} from './api'

import { fetchNotifications } from './api'

export async function subscribeToNotifications(_uid, onData, onError) {
  try {
    onData(await fetchNotifications())
  } catch (error) {
    if (onError) onError(error)
  }
  return () => {}
}
