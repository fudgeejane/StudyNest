import { useState } from 'react'
import { Mail, Send } from 'lucide-react'
import { toast } from 'sonner'
import { validateEmail, hasErrors } from '@/lib/validators'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

export default function ContactForm({ insideCard = false }) {
  const [values, setValues] = useState({
    name: '',
    email: '',
    subject: '',
    message: '',
  })
  const [errors, setErrors] = useState({})
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)

  const validate = () => {
    const next = {}
    if (!values.name.trim()) {
      next.name = 'Please enter your name.'
    }
    if (!values.email.trim()) {
      next.email = 'Please enter your email address.'
    } else if (!validateEmail(values.email)) {
      next.email = 'Please enter a valid email address.'
    }
    if (!values.subject.trim()) {
      next.subject = 'Please enter a subject.'
    }
    if (!values.message.trim()) {
      next.message = 'Please enter a message.'
    } else if (values.message.trim().length < 10) {
      next.message = 'Please write a longer message (10 characters or more).'
    }
    return next
  }

  const setField = (field, value) => {
    setValues((current) => ({ ...current, [field]: value }))
    if (errors[field]) {
      setErrors((current) => ({ ...current, [field]: '' }))
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const next = validate()
    setErrors(next)
    if (hasErrors(next)) {
      return
    }

    setSending(true)
    // There is no email backend endpoint yet. Pretend to send, then confirm.
    await new Promise((resolve) => setTimeout(resolve, 800))
    setSending(false)
    setSent(true)
    toast.success('Your message has been sent.')
  }

  const handleSendAnother = () => {
    setSent(false)
    setValues({ name: '', email: '', subject: '', message: '' })
    setErrors({})
  }

  if (sent) {
    const firstName = values.name.trim().split(' ')[0] || 'there'
    return (
      <section className={insideCard ? 'py-2 text-center' : 'rounded-lg border bg-card p-6 text-center sm:p-8'}>
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <Send className="h-6 w-6" />
        </div>
        <h3 className="mt-4 font-display text-lg font-semibold">
          Thanks, {firstName}!
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Your message has been sent. We will reply to {values.email} as soon
          as we can.
        </p>
        <Button
          type="button"
          variant="outline"
          onClick={handleSendAnother}
          className={insideCard ? 'mt-6' : 'mt-6 w-full sm:w-auto'}
        >
          Send another message
        </Button>
      </section>
    )
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className={insideCard ? 'flex flex-col gap-4' : 'space-y-5'}
    >
      <div className="space-y-2">
        <Label htmlFor="contact-name">Name</Label>
        <Input
          id="contact-name"
          autoComplete="name"
          placeholder="Your name"
          value={values.name}
          onChange={(event) => setField('name', event.target.value)}
          aria-invalid={Boolean(errors.name)}
          aria-describedby={errors.name ? 'contact-name-error' : undefined}
        />
        {errors.name ? (
          <p id="contact-name-error" className="text-xs font-medium text-destructive">
            {errors.name}
          </p>
        ) : null}
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label htmlFor="contact-email">Email address</Label>
        </div>
        <div className="relative">
          <Mail
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            id="contact-email"
            autoComplete="email"
            type="email"
            placeholder="you@school.edu"
            value={values.email}
            onChange={(event) => setField('email', event.target.value)}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'contact-email-error' : undefined}
            className="pl-10"
          />
        </div>
        {errors.email ? (
          <p id="contact-email-error" className="text-xs font-medium text-destructive">
            {errors.email}
          </p>
        ) : null}
      </div>

      <div className="space-y-2">
        <Label htmlFor="contact-subject">Subject</Label>
        <Input
          id="contact-subject"
          autoComplete="off"
          placeholder="What is this about?"
          value={values.subject}
          onChange={(event) => setField('subject', event.target.value)}
          aria-invalid={Boolean(errors.subject)}
          aria-describedby={errors.subject ? 'contact-subject-error' : undefined}
        />
        {errors.subject ? (
          <p id="contact-subject-error" className="text-xs font-medium text-destructive">
            {errors.subject}
          </p>
        ) : null}
      </div>

      <div className="space-y-2">
        <Label htmlFor="contact-message">Message</Label>
        <Textarea
          id="contact-message"
          placeholder="How can we help you?"
          value={values.message}
          onChange={(event) => setField('message', event.target.value)}
          aria-invalid={Boolean(errors.message)}
          aria-describedby={errors.message ? 'contact-message-error' : undefined}
          className="resize-none"
        />
        {errors.message ? (
          <p id="contact-message-error" className="text-xs font-medium text-destructive">
            {errors.message}
          </p>
        ) : null}
      </div>

      <Button
        type="submit"
        className={insideCard ? 'self-end' : 'w-full sm:w-auto'}
        disabled={sending}
      >
        {sending ? <Mail className="animate-spin" /> : <Send />}
        {sending ? 'Sending…' : 'Send'}
      </Button>
    </form>
  )
}
