import PageTransition from '@/components/common/PageTransition'
import ContactForm from '@/components/legal/ContactForm'

export default function Contact() {
  return (
    <PageTransition>
      <div className="container max-w-3xl py-8 sm:py-12 min-h-[100vh]">
        <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
          Contact us
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground sm:text-base">
          Send us a message and we will get back to you as soon as we can.
        </p>
        <ContactForm />
      </div>
    </PageTransition>
  )
}
