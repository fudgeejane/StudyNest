import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Info, Lightbulb, Loader2, ShieldCheck, UploadCloud } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/context/AuthContext'
import {
  CATEGORIES,
  MAX_DESCRIPTION_LENGTH,
  MAX_TITLE_LENGTH,
  MODERATION_ENABLED,
  SUBJECTS,
} from '@/lib/constants'
import {
  hasErrors,
  validateDescription,
  validateFile,
  validateNoteForm,
  validateTitle,
} from '@/lib/validators'
import { getErrorMessage } from '@/lib/utils'
import { CLOUDINARY_NOT_CONFIGURED_MESSAGE, cloudinaryReady } from '@/config/cloudinary'
import { createNote } from '@/services/notes'
import { deleteNoteFile, uploadNoteFile } from '@/services/storage'
import PageTransition from '@/components/common/PageTransition'
import FileDropzone from '@/components/notes/FileDropzone'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

const TIPS = [
  'Give your note a clear title with the subject and topic, e.g. “Calculus 1 — Limits Reviewer”.',
  'Write a sentence or two about what the file covers so students know if it’s right for them.',
  'Pick the most accurate subject and category — that’s how classmates will find it.',
  'Files can’t be replaced after uploading. To swap a file, delete the note and upload it again.',
  'Only upload notes you wrote or have permission to share.',
]

export default function Upload() {
  const { user, authReady } = useAuth()
  const navigate = useNavigate()

  const [file, setFile] = useState(null)
  const [fileError, setFileError] = useState('')
  const [values, setValues] = useState({ title: '', description: '', subject: '', category: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)

  // Ask the browser to confirm before leaving mid-upload.
  useEffect(() => {
    if (!uploading) return undefined
    const handleBeforeUnload = (event) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [uploading])

  const setField = (field, value) => {
    setValues((current) => ({ ...current, [field]: value }))
    if (errors[field]) setErrors((current) => ({ ...current, [field]: '' }))
  }

  const handleFileChange = (picked) => {
    if (!picked) {
      setFile(null)
      setFileError('')
      return
    }
    setFile(picked)
    setFileError(validateFile(picked))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (uploading) return

    const nextFileError = validateFile(file)
    const nextErrors = validateNoteForm(values)
    setFileError(nextFileError)
    setErrors(nextErrors)

    if (nextFileError || hasErrors(nextErrors)) {
      toast.error('Please fix the highlighted fields before uploading.')
      return
    }

    setUploading(true)
    setProgress(0)
    setFormError('')

    let uploaded = null
    let noteId = null

    try {
      // 1. Upload the document to Cloudinary (with live progress).
      uploaded = await uploadNoteFile(file, user.uid, setProgress)

      // 2. Save the note metadata through the API (the backend also creates
      //    the in-app upload notification and writes it to Firestore).
      noteId = await createNote({ file: uploaded, ...values })

      toast.success(
        MODERATION_ENABLED ? 'Note submitted! We’ll email you once it’s approved.' : 'Your note is live! Thanks for sharing.',
      )
      navigate(`/notes/${noteId}`, { replace: true })
    } catch (error) {
      // If the file uploaded but saving the note failed, don't leave an orphaned file behind.
      if (uploaded && !noteId) {
        await deleteNoteFile(uploaded.storagePath)
      }
      setFormError(
        getErrorMessage(error, 'Upload failed. Please check your connection and try again.'),
      )
      setProgress(0)
      toast.error('Upload failed. Please try again.')
    } finally {
      setUploading(false)
    }
  }

  if (!authReady) return null

  return (
    <PageTransition>
      <div className="container max-w-7xl py-8 sm:py-12 min-h-[100vh]">
        <Link
          to="/home"
          className="inline-flex items-center gap-1.5 rounded-md text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to browse
        </Link>

        <div className="mt-5 max-w-2xl">
          <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">Upload notes</h1>
          <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground sm:text-base">
            Add a reviewer, lecture note, or study guide to the library. It only takes a minute, and
            it might be exactly what a classmate needs.
          </p>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
          <form
            onSubmit={handleSubmit}
            noValidate
            className="space-y-8 rounded-lg border bg-card p-5 sm:p-7"
          >
            {!cloudinaryReady ? (
              <div className="flex gap-3 border-l-2 border-foreground/40 py-1 pl-4 text-sm text-foreground">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary-ink" strokeWidth={1.75} />
                <p className="leading-relaxed">
                  <strong className="font-semibold">File storage isn’t configured.</strong>{' '}
                  {CLOUDINARY_NOT_CONFIGURED_MESSAGE}
                </p>
              </div>
            ) : null}

            {MODERATION_ENABLED ? (
              <div className="flex gap-3 border-l-2 border-primary/50 py-1 pl-4 text-sm text-foreground">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary-ink" />
                <p className="leading-relaxed">
                  <strong className="font-semibold">Moderation is on.</strong> Your note will be
                  reviewed by a moderator before it appears publicly. We’ll email you when it’s
                  approved.
                </p>
              </div>
            ) : null}

            {formError ? (
              <p
                role="alert"
                className="rounded-lg border border-destructive/20 bg-destructive/10 px-4 py-3 text-sm text-destructive"
              >
                {formError}
              </p>
            ) : null}

            {/* Step 1 — file */}
            <section aria-labelledby="upload-file-heading" className="space-y-4">
              <div>
                <h2 id="upload-file-heading" className="font-display text-lg font-semibold">
                  <span className="mr-1.5 text-primary-ink">1.</span> Choose your file
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  PDFs, Word documents, PowerPoint slides, or plain text files.
                </p>
              </div>
              <FileDropzone
                file={file}
                onFileChange={handleFileChange}
                error={fileError}
                uploading={uploading}
                progress={progress}
                disabled={uploading}
              />
            </section>

            {/* Step 2 — details */}
            <section aria-labelledby="upload-details-heading" className="space-y-5">
              <div>
                <h2 id="upload-details-heading" className="font-display text-lg font-semibold">
                  <span className="mr-1.5 text-primary-ink">2.</span> Describe your note
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Good details help the right students find it.
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="note-title">Title</Label>
                  <span className="text-xs text-muted-foreground">
                    {values.title.length}/{MAX_TITLE_LENGTH}
                  </span>
                </div>
                <Input
                  id="note-title"
                  placeholder="e.g. General Chemistry — Midterm Reviewer"
                  value={values.title}
                  maxLength={MAX_TITLE_LENGTH}
                  onChange={(event) => setField('title', event.target.value)}
                  onBlur={() => {
                    if (values.title) setErrors((current) => ({ ...current, title: validateTitle(values.title) }))
                  }}
                  disabled={uploading}
                  aria-invalid={Boolean(errors.title)}
                  aria-describedby={errors.title ? 'note-title-error' : undefined}
                />
                {errors.title ? (
                  <p id="note-title-error" className="text-xs font-medium text-destructive">
                    {errors.title}
                  </p>
                ) : null}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="note-description">Description</Label>
                  <span className="text-xs text-muted-foreground">
                    {values.description.length}/{MAX_DESCRIPTION_LENGTH}
                  </span>
                </div>
                <Textarea
                  id="note-description"
                  placeholder="What does this note cover? Which chapters or topics? Is it handwritten or typed?"
                  value={values.description}
                  maxLength={MAX_DESCRIPTION_LENGTH}
                  rows={5}
                  onChange={(event) => setField('description', event.target.value)}
                  onBlur={() => {
                    if (values.description) {
                      setErrors((current) => ({
                        ...current,
                        description: validateDescription(values.description),
                      }))
                    }
                  }}
                  disabled={uploading}
                  aria-invalid={Boolean(errors.description)}
                  aria-describedby={errors.description ? 'note-description-error' : undefined}
                  className="resize-none"
                />
                {errors.description ? (
                  <p id="note-description-error" className="text-xs font-medium text-destructive">
                    {errors.description}
                  </p>
                ) : null}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="note-subject">Subject</Label>
                  <Select
                    value={values.subject}
                    onValueChange={(value) => setField('subject', value)}
                    disabled={uploading}
                  >
                    <SelectTrigger id="note-subject" aria-invalid={Boolean(errors.subject)}>
                      <SelectValue placeholder="Select a subject" />
                    </SelectTrigger>
                    <SelectContent>
                      {SUBJECTS.map((subject) => (
                        <SelectItem key={subject} value={subject}>
                          {subject}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {errors.subject ? (
                    <p className="text-xs font-medium text-destructive">{errors.subject}</p>
                  ) : null}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="note-category">Category</Label>
                  <Select
                    value={values.category}
                    onValueChange={(value) => setField('category', value)}
                    disabled={uploading}
                  >
                    <SelectTrigger id="note-category" aria-invalid={Boolean(errors.category)}>
                      <SelectValue placeholder="Select a category" />
                    </SelectTrigger>
                    <SelectContent>
                      {CATEGORIES.map((category) => (
                        <SelectItem key={category} value={category}>
                          {category}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {errors.category ? (
                    <p className="text-xs font-medium text-destructive">{errors.category}</p>
                  ) : null}
                </div>
              </div>
            </section>

            <div className="flex flex-col-reverse gap-2.5 border-t pt-6 sm:flex-row sm:items-center sm:justify-between">
              <Button asChild variant="ghost" className="sm:order-1">
                <Link to="/home">Cancel</Link>
              </Button>
              <Button
                type="submit"
                size="lg"
                disabled={uploading || !cloudinaryReady}
                className="sm:min-w-[190px] sm:order-2"
              >
                {uploading ? <Loader2 className="animate-spin" /> : <UploadCloud />}
                {uploading ? `Uploading… ${progress}%` : 'Upload note'}
              </Button>
            </div>
          </form>

          <aside className="space-y-4 lg:sticky lg:top-24">
            <div className="rounded-lg border bg-card p-5">
              <div className="flex items-center gap-2">
                <Lightbulb className="h-4 w-4 text-primary-ink" strokeWidth={1.75} />
                <h2 className="font-display text-base font-semibold">Tips for a great upload</h2>
              </div>
              <ul className="mt-4 space-y-3">
                {TIPS.map((tip) => (
                  <li key={tip} className="flex gap-2.5 text-sm leading-relaxed text-muted-foreground">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary-ink/70" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex gap-3 border-t px-1 pt-4 text-xs leading-relaxed text-muted-foreground">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary-ink" strokeWidth={1.75} />
              <p>
                By uploading, you confirm this material is your own work or that you have permission
                to share it.
              </p>
            </div>
          </aside>
        </div>
      </div>
    </PageTransition>
  )
}
