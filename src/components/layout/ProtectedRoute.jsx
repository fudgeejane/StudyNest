import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import PageLoader from '@/components/common/Loader'
import BackendSetupNotice from '@/components/common/BackendSetupNotice'

/** Wraps pages that require a signed-in user. */
export default function ProtectedRoute({ children }) {
  const { user, loading, authReady } = useAuth()
  const location = useLocation()

  if (!authReady) {
    return (
      <div className="container py-16">
        <BackendSetupNotice />
      </div>
    )
  }

  if (loading) return <PageLoader />

  if (!user) {
    const from = `${location.pathname}${location.search}`
    return <Navigate to="/login" replace state={{ from }} />
  }

  return children
}
