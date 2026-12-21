import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Loader2, UserPlus } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/context/AuthContext'
import {
  hasErrors,
  validateDisplayName,
  validateEmail,
  validatePassword,
} from '@/lib/validators'
import { getErrorMessage } from '@/lib/utils'
import AuthLayout from '@/components/layout/AuthLayout'
import BackendSetupNotice from '@/components/common/BackendSetupNotice'
import PageLoader from '@/components/common/Loader'
import PasswordInput from '@/components/common/PasswordInput'
import PageTransition from '@/components/common/PageTransition'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export default function Register() {
  const { user, loading, authReady, signUp } = useAuth()
  const navigate = useNavigate()

  const [values, setValues] = useState({
    displayName: '',
    email: '',
    password: '',
    confirmPassword: '',
  })
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)

  // Already signed in? No need to see the registration form.
  useEffect(() => {
    if (!loading && user) navigate('/home', { replace: true })
  }, [user, loading, navigate])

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
      displayName: validateDisplayName(values.displayName),
      email: validateEmail(values.email),
      password: validatePassword(values.password),
      confirmPassword: !values.confirmPassword
        ? 'Please confirm your password.'
        : values.confirmPassword !== values.password
          ? 'Passwords do not match.'
          : '',
    }
    setErrors(nextErrors)
    if (hasErrors(nextErrors)) {
      const message =
        nextErrors.displayName ||
        nextErrors.email ||
        nextErrors.password ||
        nextErrors.confirmPassword
      if (message) toast.error(message)
      return
    }

    setSubmitting(true)
    try {
      const email = values.email.trim().toLowerCase()
      const result = await signUp({
        displayName: values.displayName,
        email,
        password: values.password,
      })
      toast.success('Account created! Check your inbox for a verification code.', {
        description: result?.emailSent === false ? 'We could not send the email — you can resend it on the next screen.' : 'Enter the 6-digit code to activate your account.',
      })
      navigate(`/verify-email?email=${encodeURIComponent(email)}`, { replace: true })
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not create your account. Please try again.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <PageTransition>
      <AuthLayout>
        <div className="mx-auto w-full max-w-md">
          <h1 className="font-display text-3xl font-semibold tracking-tight">Create your account</h1>
          <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
            It’s free. Start sharing your notes and discover reviewers from classmates.
          </p>

          <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="register-name">Full name</Label>
              <Input
                id="register-name"
                autoComplete="name"
                placeholder="Juan Dela Cruz"
                maxLength={50}
                value={values.displayName}
                onChange={(event) => setField('displayName', event.target.value)}
                aria-invalid={Boolean(errors.displayName)}
                aria-describedby={errors.displayName ? 'register-name-error' : undefined}
              />
              {errors.displayName ? (
                <p id="register-name-error" className="text-xs font-medium text-destructive">
                  {errors.displayName}
                </p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="register-email">Email address</Label>
              <Input
                id="register-email"
                type="email"
                autoComplete="email"
                placeholder="you@school.edu"
                value={values.email}
                onChange={(event) => setField('email', event.target.value)}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? 'register-email-error' : undefined}
              />
              {errors.email ? (
                <p id="register-email-error" className="text-xs font-medium text-destructive">
                  {errors.email}
                </p>
              ) : null}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="register-password">Password</Label>
                <PasswordInput
                  id="register-password"
                  autoComplete="new-password"
                  placeholder="At least 8 characters"
                  value={values.password}
                  onChange={(event) => setField('password', event.target.value)}
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby={errors.password ? 'register-password-error' : 'register-password-hint'}
                />
                {errors.password ? (
                  <p id="register-password-error" className="text-xs font-medium text-destructive">
                    {errors.password}
                  </p>
                ) : (
                  <p id="register-password-hint" className="text-xs text-muted-foreground">
                    Use 8+ characters with a letter and a number.
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="register-confirm">Confirm password</Label>
                <PasswordInput
                  id="register-confirm"
                  autoComplete="new-password"
                  placeholder="Repeat your password"
                  value={values.confirmPassword}
                  onChange={(event) => setField('confirmPassword', event.target.value)}
                  aria-invalid={Boolean(errors.confirmPassword)}
                  aria-describedby={errors.confirmPassword ? 'register-confirm-error' : undefined}
                />
                {errors.confirmPassword ? (
                  <p id="register-confirm-error" className="text-xs font-medium text-destructive">
                    {errors.confirmPassword}
                  </p>
                ) : null}
              </div>
            </div>

            <Button type="submit" size="lg" className="mt-2 w-full" disabled={submitting}>
              {submitting ? <Loader2 className="animate-spin" /> : <UserPlus />}
              {submitting ? 'Creating your account…' : 'Create account'}
            </Button>

            <p className="text-center text-xs leading-relaxed text-muted-foreground">
              By creating an account, you agree to share respectful, original study materials.
            </p>
          </form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-primary-ink underline-offset-4 hover:underline">
              Log in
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
