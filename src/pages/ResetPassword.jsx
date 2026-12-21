import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, KeyRound, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/context/AuthContext'
import { validateEmail, validatePassword } from '@/lib/validators'
import { getErrorMessage } from '@/lib/utils'
import AuthLayout from '@/components/layout/AuthLayout'
import PageTransition from '@/components/common/PageTransition'
import PasswordInput from '@/components/common/PasswordInput'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export default function ResetPassword() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { resetPasswordConfirm } = useAuth()

  const [email, setEmail] = useState((params.get('email') || '').trim().toLowerCase())
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)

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
    const passwordError = validatePassword(password)
    if (passwordError) {
      toast.error(passwordError)
      return
    }
    if (password !== confirmPassword) {
      toast.error('Passwords do not match.')
      return
    }

    setSubmitting(true)
    try {
      await resetPasswordConfirm(email, code, password)
      toast.success('Password updated. You can sign in now.')
      navigate('/login', { replace: true })
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not reset your password. Please try again.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <PageTransition>
      <AuthLayout>
        <div className="mx-auto w-full max-w-md">
          <KeyRound className="h-7 w-7 text-primary-ink" strokeWidth={1.5} />
          <h1 className="mt-5 font-display text-3xl font-semibold tracking-tight">Choose a new password</h1>
          <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
            Enter the reset code from your email and pick a new password (8+ characters, with a letter
            and a number).
          </p>

          <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-5">
            <div className="space-y-2">
              <Label htmlFor="reset-email">Email address</Label>
              <Input
                id="reset-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="reset-code">Reset code</Label>
              <Input
                id="reset-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="000000"
                maxLength={6}
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                className="text-center font-mono text-lg tracking-[0.3em]"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="reset-password">New password</Label>
              <PasswordInput
                id="reset-password"
                autoComplete="new-password"
                placeholder="At least 8 characters"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="reset-confirm">Confirm password</Label>
              <PasswordInput
                id="reset-confirm"
                autoComplete="new-password"
                placeholder="Repeat your password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
              />
            </div>

            <Button type="submit" size="lg" className="w-full" disabled={submitting}>
              {submitting ? <Loader2 className="animate-spin" /> : <KeyRound />}
              {submitting ? 'Updating…' : 'Set new password'}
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
