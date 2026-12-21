import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, Loader2, LogIn } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/context/AuthContext'
import { hasErrors, validateEmail, validatePassword } from '@/lib/validators'
import { getErrorMessage } from '@/lib/utils'
import AuthLayout from '@/components/layout/AuthLayout'
import BackendSetupNotice from '@/components/common/BackendSetupNotice'
import PageLoader from '@/components/common/Loader'
import PasswordInput from '@/components/common/PasswordInput'
import PageTransition from '@/components/common/PageTransition'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export default function Login() {
  const { user, loading, authReady, signIn } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const from =
    typeof location.state?.from === 'string' && location.state.from.startsWith('/')
      ? location.state.from
      : '/home'

  const [values, setValues] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)

  // If the visitor is already signed in, send them on their way.
  useEffect(() => {
    if (!loading && user) navigate(from, { replace: true })
  }, [user, loading, from, navigate])

  if (loading) return <PageLoader />

  if (!authReady) {
    return (
      <div className="container py-16">
        <BackendSetupNotice />
      </div>
    )
  }

  const setField = (field, value) => {
    setValues((current) => ({ ...current, [field]: value }))
    if (errors[field]) setErrors((current) => ({ ...current, [field]: '' }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const nextErrors = {
      email: validateEmail(values.email),
      password: validatePassword(values.password, { requireStrong: false }),
    }
    setErrors(nextErrors)
    if (hasErrors(nextErrors)) {
      const message = nextErrors.email || nextErrors.password
      if (message) toast.error(message)
      return
    }

    setSubmitting(true)
    try {
      const signedIn = await signIn(values)
      const firstName = signedIn.displayName?.split(' ')[0]
      toast.success(firstName ? `Welcome back, ${firstName}!` : 'Welcome back!')
      navigate(from, { replace: true })
    } catch (error) {
      if (error.code === 'EMAIL_NOT_VERIFIED') {
        toast.error(error.message)
        toast.info('Verify your email', {
          action: {
            label: 'Verify',
            onClick: () => navigate(`/verify-email?email=${encodeURIComponent(error.data?.email || values.email.trim().toLowerCase())}`),
          },
        })
        return
      }
      toast.error(getErrorMessage(error, 'Could not log you in. Please try again.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <PageTransition>
      <AuthLayout>
        <div className="mx-auto w-full max-w-md">
          <h1 className="font-display text-3xl font-semibold tracking-tight">Log in to StudyNest</h1>
          <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
            Pick up where you left off — manage your notes, download reviewers, and see what’s new.
          </p>

          <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-5">
            <div className="space-y-2">
              <Label htmlFor="login-email">Email address</Label>
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                placeholder="you@school.edu"
                value={values.email}
                onChange={(event) => setField('email', event.target.value)}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? 'login-email-error' : undefined}
              />
              {errors.email ? (
                <p id="login-email-error" className="text-xs font-medium text-destructive">
                  {errors.email}
                </p>
              ) : null}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="login-password">Password</Label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-primary-ink underline-offset-4 hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <PasswordInput
                id="login-password"
                autoComplete="current-password"
                placeholder="Enter your password"
                value={values.password}
                onChange={(event) => setField('password', event.target.value)}
                aria-invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? 'login-password-error' : undefined}
              />
              {errors.password ? (
                <p id="login-password-error" className="text-xs font-medium text-destructive">
                  {errors.password}
                </p>
              ) : null}
            </div>

            <Button type="submit" size="lg" className="w-full" disabled={submitting}>
              {submitting ? <Loader2 className="animate-spin" /> : <LogIn />}
              {submitting ? 'Logging in…' : 'Log in'}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            New to StudyNest?{' '}
            <Link to="/register" className="font-semibold text-primary-ink underline-offset-4 hover:underline">
              Create an account
            </Link>
          </p>

          <div className="mt-8 border-t pt-5">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-md text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to home
            </Link>
          </div>
        </div>
      </AuthLayout>
    </PageTransition>
  )
}
