import { useState } from 'react'
import { KeyRound, Loader2, Mail } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/context/AuthContext'
import { validatePassword } from '@/lib/validators'
import { getErrorMessage } from '@/lib/utils'
import PasswordInput from '@/components/common/PasswordInput'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export default function AccountSettings() {
  const { user, changePassword, sendAccountPasswordReset } = useAuth()
  const [values, setValues] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  })
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [changingPassword, setChangingPassword] = useState(false)
  const [sendingReset, setSendingReset] = useState(false)

  const updatePasswordField = (field, value) => {
    setValues((current) => ({ ...current, [field]: value }))
    setFieldErrors((current) => ({ ...current, [field]: '' }))
    setFormError('')
  }

  const handleChangePassword = async (event) => {
    event.preventDefault()
    const errors = {
      currentPassword: values.currentPassword ? '' : 'Enter your current password.',
      newPassword: validatePassword(values.newPassword),
      confirmPassword:
        values.confirmPassword === values.newPassword ? '' : 'Passwords do not match.',
    }
    if (values.currentPassword && values.currentPassword === values.newPassword) {
      errors.newPassword = 'Choose a password different from your current one.'
    }
    setFieldErrors(errors)
    if (Object.values(errors).some(Boolean)) return

    setChangingPassword(true)
    setFormError('')
    try {
      await changePassword(values.currentPassword, values.newPassword)
      setValues({ currentPassword: '', newPassword: '', confirmPassword: '' })
      setFieldErrors({})
      toast.success('Password changed successfully.')
    } catch (error) {
      setFormError(getErrorMessage(error, 'Could not change your password. Please try again.'))
    } finally {
      setChangingPassword(false)
    }
  }

  const handlePasswordReset = async () => {
    setSendingReset(true)
    try {
      await sendAccountPasswordReset()
      toast.success('Password reset code sent. Check your inbox.')
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not send the reset code. Please try again.'))
    } finally {
      setSendingReset(false)
    }
  }

  return (
    <div className="space-y-4">
        <section className="settings-card" aria-labelledby="account-email-heading">
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-primary-ink" />
            <h2 id="account-email-heading" className="font-display text-lg font-semibold">
              Sign-in email
            </h2>
          </div>
          <div className="pace-y-1">
            <Label htmlFor="account-email">Email address</Label>
            <Input
              id="account-email"
              type="email"
              value={user?.email || ''}
              disabled
              readOnly
            />
            <p className="text-xs mt-2 leading-5 text-muted-foreground">
              Your email is used to sign in and cannot be changed here.
            </p>
          </div>
        </section>

        <section className="settings-card" aria-labelledby="account-password-heading">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-primary-ink" />
            <h2 id="account-password-heading" className="font-display text-lg font-semibold">
              Change password
            </h2>
          </div>
          <form onSubmit={handleChangePassword} noValidate className="space-y-4">
            {formError ? (
              <p
                role="alert"
                className="rounded-md border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                {formError}
              </p>
            ) : null}
            <div className="space-y-1.5">
              <Label htmlFor="current-password">Current password</Label>
              <PasswordInput
                id="current-password"
                autoComplete="current-password"
                value={values.currentPassword}
                onChange={(event) => updatePasswordField('currentPassword', event.target.value)}
                aria-invalid={Boolean(fieldErrors.currentPassword)}
                aria-describedby={fieldErrors.currentPassword ? 'current-password-error' : undefined}
              />
              {fieldErrors.currentPassword ? (
                <p id="current-password-error" className="text-xs text-destructive">
                  {fieldErrors.currentPassword}
                </p>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-password">New password</Label>
              <PasswordInput
                id="new-password"
                autoComplete="new-password"
                value={values.newPassword}
                onChange={(event) => updatePasswordField('newPassword', event.target.value)}
                aria-invalid={Boolean(fieldErrors.newPassword)}
                aria-describedby={fieldErrors.newPassword ? 'new-password-error' : 'new-password-hint'}
              />
              {fieldErrors.newPassword ? (
                <p id="new-password-error" className="text-xs text-destructive">
                  {fieldErrors.newPassword}
                </p>
              ) : (
                <p id="new-password-hint" className="text-xs text-muted-foreground">
                  Use at least 8 characters, including a letter and a number.
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="confirm-password">Confirm new password</Label>
              <PasswordInput
                id="confirm-password"
                autoComplete="new-password"
                value={values.confirmPassword}
                onChange={(event) => updatePasswordField('confirmPassword', event.target.value)}
                aria-invalid={Boolean(fieldErrors.confirmPassword)}
                aria-describedby={fieldErrors.confirmPassword ? 'confirm-password-error' : undefined}
              />
              {fieldErrors.confirmPassword ? (
                <p id="confirm-password-error" className="text-xs text-destructive">
                  {fieldErrors.confirmPassword}
                </p>
              ) : null}
            </div>
            <div className="flex gap-2 justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={handlePasswordReset}
                disabled={sendingReset}
              >
                {sendingReset ? 'Sending…' : 'Reset Password'}
              </Button>

              <Button type="submit" disabled={changingPassword}>
                {changingPassword ? 'Changing password…' : 'Change password'}
              </Button>
            </div>
          </form>
        </section>
    </div>
  )
}
