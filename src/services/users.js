/** User profile API — the backend reads/writes users/{uid} in Firestore. */
export { updateMyProfile as updateUserProfile } from './api'

export async function getUserProfile(_uid) {
  // AuthContext already holds the current user's profile; kept for compatibility.
  return null
}
