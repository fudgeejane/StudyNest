import { useEffect, useState } from 'react'
import { Loader2, Save } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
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
import { CATEGORIES, MAX_DESCRIPTION_LENGTH, MAX_TITLE_LENGTH, SUBJECTS } from '@/lib/constants'
import { hasErrors, validateNoteForm } from '@/lib/validators'
import { getErrorMessage } from '@/lib/utils'
import { updateNote } from '@/services/notes'

/** Edit a note's title, description, subject, and category (metadata only). */
export default function EditNoteDialog({ note, open, onOpenChange, onSaved }) {
  const [values, setValues] = useState({ title: '', description: '', subject: '', category: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  // Load the note's current values whenever the dialog opens.
  useEffect(() => {
    if (open && note) {
      setValues({
        title: note.title || '',
        description: note.description || '',
        subject: note.subject || '',
        category: note.category || '',
      })
      setErrors({})
      setFormError('')
    }
  }, [open, note])

  const setField = (field, value) => {
    setValues((current) => ({ ...current, [field]: value }))
    if (errors[field]) setErrors((current) => ({ ...current, [field]: '' }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const nextErrors = validateNoteForm(values)
    setErrors(nextErrors)
    if (hasErrors(nextErrors)) return

    setSaving(true)
    setFormError('')
    try {
      await updateNote(note.id, values)
      toast.success('Note updated successfully.')
      if (onSaved) onSaved(note.id, values)
      onOpenChange(false)
    } catch (error) {
      setFormError(getErrorMessage(error, 'Could not update the note. Please try again.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !saving && onOpenChange(next)}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Edit note details</DialogTitle>
          <DialogDescription>
            Update how this note appears to other students. The attached file stays the same.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {formError ? (
            <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {formError}
            </p>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="edit-title">Title</Label>
            <Input
              id="edit-title"
              value={values.title}
              onChange={(event) => setField('title', event.target.value)}
              maxLength={MAX_TITLE_LENGTH}
              aria-invalid={Boolean(errors.title)}
            />
            {errors.title ? <p className="text-xs text-destructive">{errors.title}</p> : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="edit-description">Description</Label>
            <Textarea
              id="edit-description"
              value={values.description}
              onChange={(event) => setField('description', event.target.value)}
              maxLength={MAX_DESCRIPTION_LENGTH}
              rows={4}
              aria-invalid={Boolean(errors.description)}
            />
            {errors.description ? (
              <p className="text-xs text-destructive">{errors.description}</p>
            ) : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="edit-subject">Subject</Label>
              <Select value={values.subject} onValueChange={(value) => setField('subject', value)}>
                <SelectTrigger id="edit-subject" aria-invalid={Boolean(errors.subject)}>
                  <SelectValue placeholder="Select subject" />
                </SelectTrigger>
                <SelectContent>
                  {SUBJECTS.map((subject) => (
                    <SelectItem key={subject} value={subject}>
                      {subject}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.subject ? <p className="text-xs text-destructive">{errors.subject}</p> : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-category">Category</Label>
              <Select value={values.category} onValueChange={(value) => setField('category', value)}>
                <SelectTrigger id="edit-category" aria-invalid={Boolean(errors.category)}>
                  <SelectValue placeholder="Select category" />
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
                <p className="text-xs text-destructive">{errors.category}</p>
              ) : null}
            </div>
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? <Loader2 className="animate-spin" /> : <Save />}
              {saving ? 'Saving…' : 'Save changes'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
