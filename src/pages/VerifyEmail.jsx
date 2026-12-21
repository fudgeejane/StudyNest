import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Loader2, MailCheck } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/context/AuthContext'
import { validateEmail } from '@/lib/validators'
import { getErrorMessage } from '@/lib/utils'
import AuthLayout from '@/components/layout/AuthLayout'
import PageTransition from '@/components/common/PageTransition'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export default function VerifyEmail() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { user, loading, verifyEmailCode, resendVerificationCode } = useAuth()

  const [email, setEmail] = useState((params.get('email') || '').trim().toLowerCase())
  const [code, setCode] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [resending, setResending] = useState(false)

  useEffect(() => {
    if (!loading && user) navigate('/home', { replace: true })
  }, [user, loading, navigate])

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (validateEmail(email)) {
      toast.error('Please enter a valid email address.')
      return
    }
    if (!/^\d{6}$/.test(code.trim())) {
      toast.error('Enter the 6-digit code from your email.')
      return
    }

    setSubmitting(true)
    try {
      await verifyEmailCode(email, code)
      toast.success('Email verified. Welcome to StudyNest!')
      navigate('/home', { replace: true })
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not verify your email. Please try again.'))
    } finally {
      setSubmitting(false)
    }
  }

  const handleResend = async () => {
    if (validateEmail(email)) {
      toast.error('Please enter a valid email address first.')
      return
    }
    setResending(true)
    try {
      const result = await resendVerificationCode(email)
      if (result?.emailSent === false) throw new Error('The email could not be sent right now.')
      toast.success('A new code is on its way. Check your inbox.')
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not resend the code. Please try again.'))
    } finally {
      setResending(false)
    }
  }

  return (
    <PageTransition>
      <AuthLayout>
        <div className="mx-auto w-full max-w-md">
          <MailCheck className="h-7 w-7 text-primary-ink" strokeWidth={1.5} />
          <h1 className="mt-5 font-display text-3xl font-semibold tracking-tight">Verify your email</h1>
          <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
            Enter the 6-digit code we sent you to activate your account. Codes expire after 10 minutes.
          </p>

          <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-5">
            <div className="space-y-2">
              <Label htmlFor="verify-email">Email address</Label>
              <Input
                id="verify-email"
                type="email"
                autoComplete="email"
                placeholder="you@school.edu"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="verify-code">Verification code</Label>
              <Input
                id="verify-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="000000"
                maxLength={6}
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                className="text-center font-mono text-lg tracking-[0.3em]"
              />
            </div>

            <Button type="submit" size="lg" className="w-full" disabled={submitting}>
              {submitting ? <Loader2 className="animate-spin" /> : <MailCheck />}
              {submitting ? 'Verifying…' : 'Verify email'}
            </Button>
          </form>

          <p className="mt-5 text-center text-sm text-muted-foreground">
            Didn’t get a code?{' '}
            <button
              type="button"
              onClick={handleResend}
              disabled={resending}
              className="font-semibold text-primary-ink underline-offset-4 hover:underline disabled:opacity-60"
            >
              {resending ? 'Sending…' : 'Resend code'}
            </button>
          </p>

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
