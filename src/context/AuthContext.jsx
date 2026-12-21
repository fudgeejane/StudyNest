import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import {
  changePassword as apiChangePassword,
  clearAccessToken,
  forgotPassword,
  getAccessToken,
  getMe,
  loginUser,
  logoutUser,
  refreshSession,
  registerUser,
  resendVerification,
  resetPassword as apiResetPassword,
  sendPasswordReset,
  updateMyProfile,
  verifyEmail,
} from '@/services/api'

const AuthContext = createContext(null)
const AUTH_RETRY_DELAYS = [300, 700, 1400, 2500]

function isTransientAuthError(error) {
  const status = error?.status
  return !Number.isInteger(status) || status === 0 || status >= 500
}

function wait(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}

async function restoreUserSession() {
  let lastError

  for (let attempt = 0; attempt <= AUTH_RETRY_DELAYS.length; attempt += 1) {
    let current = null
    try {
      current = await getMe()
    } catch (error) {
      lastError = error
    }

    if (current) return current

    try {
      return await refreshSession()
    } catch (error) {
      lastError = error
    }

    if (!isTransientAuthError(lastError)) throw lastError
    if (attempt < AUTH_RETRY_DELAYS.length) await wait(AUTH_RETRY_DELAYS[attempt])
  }

  throw lastError || new Error('Could not restore the current session.')
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  // Restore a session from the httpOnly access token cookie on app startup.
  // This runs on every load and ensures the user isn't flashed to the login
  // page when closing/opening the tab. A "who am I" endpoint is called before
  // rendering protected routes.
  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const restoredUser = await restoreUserSession()
        if (active) setUser(restoredUser || null)
      } catch (error) {
        console.error('[auth/restore] Could not restore the session:', error)
        if (active) setUser(null)
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [])

  const signUp = useCallback(async ({ displayName, email, password }) => {
    return registerUser({ displayName, email: email.trim().toLowerCase(), password })
  }, [])

  const signIn = useCallback(async ({ email, password }) => {
    const current = await loginUser(email.trim().toLowerCase(), password)
    setUser(current)
    return current
  }, [])

  const verifyEmailCode = useCallback(async (email, code) => {
    const current = await verifyEmail(email.trim().toLowerCase(), code.trim())
    setUser(current)
    return current
  }, [])

  const resendVerificationCode = useCallback(async (email) => {
    return resendVerification(email.trim().toLowerCase())
  }, [])

  const signOutUser = useCallback(async () => {
    await logoutUser()
    setUser(null)
  }, [])

  const resetPassword = useCallback(async (email) => {
    return forgotPassword(email.trim().toLowerCase())
  }, [])

  const resetPasswordConfirm = useCallback(async (email, code, password) => {
    return apiResetPassword(email.trim().toLowerCase(), code.trim(), password)
  }, [])

  const sendAccountPasswordReset = useCallback(async () => {
    if (!user?.email) throw new Error('You are not signed in.')
    return sendPasswordReset()
  }, [user?.email])

  const changePassword = useCallback(
    async (currentPassword, newPassword) => {
      return apiChangePassword(currentPassword, newPassword)
    },
    [],
  )

  const updateProfileInfo = useCallback(async ({
    displayName,
    photoURL = '',
    bio = '',
    schoolLevel = '',
    school = '',
    socials = {},
  }) => {
    const result = await updateMyProfile({
      displayName: displayName.trim(),
      photoURL: photoURL.trim(),
      bio: bio.trim(),
      schoolLevel,
      school: school.trim(),
      socials,
    })
    if (result.user) setUser(result.user)
    return { emailSent: Boolean(result.emailSent) }
  }, [])

  const value = useMemo(
    () => ({
      user,
      // The profile lives on the same user record now.
      profile: user,
      loading,
      authReady: true,
      displayName: user?.displayName || 'Student',
      photoURL: user?.photoURL || '',
      bio: user?.bio || '',
      schoolLevel: user?.schoolLevel || '',
      school: user?.school || '',
      socials: user?.socials || {},
      signUp,
      signIn,
      signOutUser,
      verifyEmailCode,
      resendVerificationCode,
      resetPassword,
      resetPasswordConfirm,
      sendAccountPasswordReset,
      changePassword,
      updateProfileInfo,
    }),
    [
      user,
      loading,
      signUp,
      signIn,
      signOutUser,
      verifyEmailCode,
      resendVerificationCode,
      resetPassword,
      resetPasswordConfirm,
      sendAccountPasswordReset,
      changePassword,
      updateProfileInfo,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside an AuthProvider')
  return context
}