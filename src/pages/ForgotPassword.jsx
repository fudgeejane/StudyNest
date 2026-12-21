import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, KeyRound, Loader2, Send } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/context/AuthContext'
import { validateEmail } from '@/lib/validators'
import { getErrorMessage } from '@/lib/utils'
import AuthLayout from '@/components/layout/AuthLayout'
import BackendSetupNotice from '@/components/common/BackendSetupNotice'
import PageTransition from '@/components/common/PageTransition'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export default function ForgotPassword() {
  const { authReady, resetPassword } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (!authReady) {
    return (
      <div className="container py-16">
        <BackendSetupNotice />
      </div>
    )
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const emailError = validateEmail(email)
    setError(emailError)
    if (emailError) {
      toast.error(emailError)
      return
    }

    setSubmitting(true)
    try {
      const clean = email.trim().toLowerCase()
      await resetPassword(clean)
      toast.success('Reset code sent. Check your inbox.')
      navigate(`/reset-password?email=${encodeURIComponent(clean)}`, { replace: true })
    } catch (err) {
      toast.error(
        getErrorMessage(err, 'We couldn’t send the reset code. Please check the address and try again.')
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <PageTransition>
      <AuthLayout>
        <div className="mx-auto w-full max-w-md">
          <KeyRound className="h-7 w-7 text-primary-ink" strokeWidth={1.5} />
          <h1 className="mt-5 font-display text-3xl font-semibold tracking-tight">Forgot your password?</h1>
          <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
            No worries. Enter the email you registered with and we’ll send you a 6-digit reset code.
          </p>

          <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-5">
            <div className="space-y-2">
              <Label htmlFor="forgot-email">Email address</Label>
              <Input
                id="forgot-email"
                type="email"
                autoComplete="email"
                placeholder="you@school.edu"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value)
                  if (error) setError('')
                }}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'forgot-email-error' : undefined}
              />
              {error ? (
                <p id="forgot-email-error" className="text-xs font-medium text-destructive">
                  {error}
                </p>
              ) : null}
            </div>

            <Button type="submit" size="lg" className="w-full" disabled={submitting}>
              {submitting ? <Loader2 className="animate-spin" /> : <Send />}
              {submitting ? 'Sending…' : 'Send reset code'}
            </Button>
          </form>

          <div className="mt-8 border-t pt-5">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 rounded-md text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to login
            </Link>
          </div>
        </div>
      </AuthLayout>
    </PageTransition>
  )
}
