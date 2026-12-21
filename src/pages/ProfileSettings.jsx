import { useEffect, useRef, useState } from 'react'
import { CalendarDays, Camera, Loader2, RotateCcw, Save } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/context/AuthContext'
import { hasErrors, validateDisplayName } from '@/lib/validators'
import { formatDate, getErrorMessage } from '@/lib/utils'
import UserAvatar from '@/components/common/UserAvatar'
import { uploadProfilePhoto } from '@/services/storage'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

const BIO_MAX_LENGTH = 200
const SCHOOL_LEVELS = ['', 'High School', 'Senior High School', 'College']
const SOCIAL_FIELDS = [
  ['instagram', 'Instagram'],
  ['facebook', 'Facebook'],
  ['linkedin', 'LinkedIn'],
]

function emptySocials() {
  return { instagram: '', facebook: '', linkedin: '' }
}

function profileValues({ displayName = '', photoURL = '', bio = '', schoolLevel = '', school = '', socials = {} }) {
  return {
    displayName,
    photoURL,
    bio,
    schoolLevel,
    school,
    socials: { ...emptySocials(), ...socials },
  }
}

function validateProfile(values) {
  const errors = {
    displayName: validateDisplayName(values.displayName),
    bio: '',
    schoolLevel: SCHOOL_LEVELS.includes(values.schoolLevel) ? '' : 'Choose a valid school level.',
    school: values.school.trim().length > 100 ? 'School name must be 100 characters or fewer.' : '',
    instagram: '',
    facebook: '',
    linkedin: '',
  }
  if (values.bio.trim().length > BIO_MAX_LENGTH) {
    errors.bio = `Bio must be ${BIO_MAX_LENGTH} characters or fewer.`
  }
  for (const [platform, url] of Object.entries(values.socials)) {
    if (url.trim().length > 300 || (url.trim() && !/^https?:\/\/\S+$/i.test(url.trim()))) {
      errors[platform] = 'Enter a full URL starting with http:// or https://.'
    }
  }
  return errors
}

export default function ProfileSettings() {
  const {
    user,
    displayName,
    photoURL,
    bio,
    schoolLevel,
    school,
    socials,
    updateProfileInfo,
    profile,
  } = useAuth()
  const [values, setValues] = useState(() => profileValues({}))
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const photoInputRef = useRef(null)

  useEffect(() => {
    setValues(profileValues({ displayName, photoURL, bio, schoolLevel, school, socials }))
  }, [displayName, photoURL, bio, schoolLevel, school, socials])

  const dirty =
    values.displayName !== (displayName || '') ||
    values.photoURL !== (photoURL || '') ||
    values.bio !== (bio || '') ||
    values.schoolLevel !== (schoolLevel || '') ||
    values.school !== (school || '') ||
    SOCIAL_FIELDS.some(([key]) => values.socials[key] !== (socials?.[key] || ''))

  const setField = (field, value) => {
    setValues((current) => ({ ...current, [field]: value }))
    if (errors[field]) setErrors((current) => ({ ...current, [field]: '' }))
  }

  const setSocial = (field, value) => {
    setValues((current) => ({ ...current, socials: { ...current.socials, [field]: value } }))
    if (errors[field]) setErrors((current) => ({ ...current, [field]: '' }))
  }

  const handleReset = () => {
    setValues(profileValues({ displayName, photoURL, bio, schoolLevel, school, socials }))
    setErrors({})
    setFormError('')
  }

  const handlePhotoChange = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    setUploadingPhoto(true)
    setFormError('')
    try {
      const uploadedPhotoURL = await uploadProfilePhoto(file, user.uid)
      setField('photoURL', uploadedPhotoURL)
      toast.success('Photo uploaded. Save your profile to apply it.')
    } catch (error) {
      setFormError(getErrorMessage(error, 'Could not upload your profile photo. Please try again.'))
    } finally {
      setUploadingPhoto(false)
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const nextErrors = validateProfile(values)
    setErrors(nextErrors)
    if (hasErrors(nextErrors)) return
    if (!dirty) {
      toast.info('Nothing has changed yet.')
      return
    }

    setSaving(true)
    setFormError('')
    try {
      const result = await updateProfileInfo(values)
      toast.success(
        result?.emailSent
          ? 'Profile updated. A confirmation email is on its way.'
          : 'Profile updated successfully.',
      )
    } catch (error) {
      setFormError(getErrorMessage(error, 'Could not update your profile. Please try again.'))
    } finally {
      setSaving(false)
    }
  }

  const memberSince = profile?.createdAt ? formatDate(profile.createdAt) : null
  const previewName = values.displayName.trim() || displayName || 'Student'

  return (
      <form onSubmit={handleSubmit} noValidate className="settings-card">
          <div className="flex items-center gap-4 border-b border-border pb-5">
            <UserAvatar name={previewName} src={values.photoURL} className="h-14 w-14 shrink-0 text-lg" />
            <div className="min-w-0">
              <h2 className="break-words font-display text-lg font-semibold text-foreground">
                {previewName}
              </h2>
              <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                <CalendarDays className="h-4 w-4 shrink-0" aria-hidden="true" />
                {memberSince ? `Member since ${memberSince}` : 'StudyNest member'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={photoInputRef}
              id="profile-photo-file"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={handlePhotoChange}
              disabled={uploadingPhoto || saving}
            />
            <Button
              type="button"
              variant="outline"
              onClick={() => photoInputRef.current?.click()}
              disabled={uploadingPhoto || saving}
            >
              {uploadingPhoto ? <Loader2 className="animate-spin" /> : <Camera />}
              {uploadingPhoto ? 'Uploading photo…' : 'Upload photo'}
            </Button>
           
            <p className="text-xs text-muted-foreground">JPG, PNG, or WebP; up to 5 MB.</p>
          </div>

          {formError ? (
            <p
              role="alert"
              className="rounded-lg border border-destructive/20 bg-destructive/10 px-4 py-3 text-sm text-destructive"
            >
              {formError}
            </p>
          ) : null}

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="profile-name">Display name</Label>
              <Input
                id="profile-name"
                autoComplete="name"
                placeholder="Your name"
                value={values.displayName}
                maxLength={50}
                onChange={(event) => setField('displayName', event.target.value)}
                aria-invalid={Boolean(errors.displayName)}
                aria-describedby={errors.displayName ? 'profile-name-error' : 'profile-name-hint'}
              />
              {errors.displayName ? (
                <p id="profile-name-error" className="text-xs font-medium text-destructive">
                  {errors.displayName}
                </p>
              ) : (
                <p id="profile-name-hint" className="text-xs text-muted-foreground">
                  Shown on every note you upload.
                </p>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="profile-bio">Short bio</Label>
                <span className="text-xs text-muted-foreground">
                  {values.bio.trim().length}/{BIO_MAX_LENGTH}
                </span>
              </div>
              <Textarea
                id="profile-bio"
                rows={4}
                placeholder="e.g. 2nd year BS Computer Science — sharing my review notes for finals."
                value={values.bio}
                maxLength={BIO_MAX_LENGTH}
                onChange={(event) => setField('bio', event.target.value)}
                aria-invalid={Boolean(errors.bio)}
                aria-describedby={errors.bio ? 'profile-bio-error' : 'profile-bio-hint'}
              />
              {errors.bio ? (
                <p id="profile-bio-error" className="text-xs font-medium text-destructive">
                  {errors.bio}
                </p>
              ) : (
                <p id="profile-bio-hint" className="text-xs text-muted-foreground">
                  Optional. A short line about your course or study style.
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="profile-school-level">School level attainment</Label>
              <select
                id="profile-school-level"
                value={values.schoolLevel}
                onChange={(event) => setField('schoolLevel', event.target.value)}
                aria-invalid={Boolean(errors.schoolLevel)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">Select school level (optional)</option>
                {SCHOOL_LEVELS.slice(1).map((level) => (
                  <option key={level} value={level}>{level}</option>
                ))}
              </select>
              {errors.schoolLevel ? (
                <p className="text-xs font-medium text-destructive">{errors.schoolLevel}</p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="profile-school">School name</Label>
              <Input
                id="profile-school"
                placeholder="Your school or college"
                value={values.school}
                maxLength={100}
                onChange={(event) => setField('school', event.target.value)}
                aria-invalid={Boolean(errors.school)}
              />
              {errors.school ? (
                <p className="text-xs font-medium text-destructive">{errors.school}</p>
              ) : (
                <p className="text-xs text-muted-foreground">Optional. Leave blank if you prefer not to share it.</p>
              )}
            </div>

            <div className="space-y-3 border-t border-border pt-5">
              <div>
                <h3 className="font-display text-sm font-medium">Social links</h3>
                <p className="mt-1 text-xs text-muted-foreground">Optional public links. Add the full URL.</p>
              </div>
              {SOCIAL_FIELDS.map(([key, label]) => (
                <div key={key} className="space-y-1.5">
                  <Label htmlFor={`profile-${key}`}>{label}</Label>
                  <Input
                    id={`profile-${key}`}
                    type="url"
                    inputMode="url"
                    placeholder={`https://${key}.com/your-profile`}
                    value={values.socials[key]}
                    maxLength={300}
                    onChange={(event) => setSocial(key, event.target.value)}
                    aria-invalid={Boolean(errors[key])}
                  />
                  {errors[key] ? (
                    <p className="text-xs font-medium text-destructive">{errors[key]}</p>
                  ) : null}
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2.5 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
            {dirty ? (
              <Button
                type="button"
                variant="ghost"
                onClick={handleReset}
                disabled={saving}
              >
                <RotateCcw />
                Reset changes
              </Button>
            ) : (
              <span className="hidden sm:block" />
            )}
            <Button type="submit" size="lg" disabled={saving || uploadingPhoto || !dirty} className="sm:min-w-[170px]">
              {saving ? <Loader2 className="animate-spin" /> : <Save />}
              {saving ? 'Saving…' : 'Save profile'}
            </Button>
          </div>
      </form>
  )
}
