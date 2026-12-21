export default function FaqList({ variant = 'default' }) {
  const isSettings = variant === 'settings'

  return (
    <div className={isSettings ? 'divide-y divide-border' : 'space-y-2 rounded-lg border border-border'}>
      <details className={isSettings ? 'group' : 'group border-b border-border/50 last:border-b-0'}>
        <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-4 rounded-lg px-4 py-3 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
          How do I upload notes?
          <span aria-hidden="true" className="text-lg leading-none text-primary-ink transition-transform group-open:rotate-45">+</span>
        </summary>
        <p className="px-4 pb-4 text-sm leading-5 text-muted-foreground">
          Log in, go to Upload, choose your file, add a title and subject, then
          publish it.
        </p>
      </details>

      <details className={isSettings ? 'group' : 'group border-b border-border/50 last:border-b-0'}>
        <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-4 rounded-lg px-4 py-3 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
          Can I download notes for free?
          <span aria-hidden="true" className="text-lg leading-none text-primary-ink transition-transform group-open:rotate-45">+</span>
        </summary>
        <p className="px-4 pb-4 text-sm leading-5 text-muted-foreground">
          Yes. All notes on StudyNest are free to download for personal study.
        </p>
      </details>

      <details className={isSettings ? 'group' : 'group border-b border-border/50 last:border-b-0'}>
        <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-4 rounded-lg px-4 py-3 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
          Who owns the notes I upload?
          <span aria-hidden="true" className="text-lg leading-none text-primary-ink transition-transform group-open:rotate-45">+</span>
        </summary>
        <p className="px-4 pb-4 text-sm leading-5 text-muted-foreground">
          You do. You keep ownership of everything you upload.
        </p>
      </details>

      <details className={isSettings ? 'group' : 'group border-b border-border/50 last:border-b-0'}>
        <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-4 rounded-lg px-4 py-3 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
          What files can I upload?
          <span aria-hidden="true" className="text-lg leading-none text-primary-ink transition-transform group-open:rotate-45">+</span>
        </summary>
        <p className="px-4 pb-4 text-sm leading-5 text-muted-foreground">
          PDF, DOC, DOCX, PPT, PPTX, and TXT files, up to 15 MB each.
        </p>
      </details>

      <details className={isSettings ? 'group' : 'group border-b border-border/50 last:border-b-0'}>
        <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-4 rounded-lg px-4 py-3 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
          How do I delete my account?
          <span aria-hidden="true" className="text-lg leading-none text-primary-ink transition-transform group-open:rotate-45">+</span>
        </summary>
        <p className="px-4 pb-4 text-sm leading-5 text-muted-foreground">
          Open Settings and delete your account. Your profile and uploaded
          notes are removed.
        </p>
      </details>

      <details className={isSettings ? 'group' : 'group border-b border-border/50 last:border-b-0'}>
        <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-4 rounded-lg px-4 py-3 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
          What data do you collect?
          <span aria-hidden="true" className="text-lg leading-none text-primary-ink transition-transform group-open:rotate-45">+</span>
        </summary>
        <p className="px-4 pb-4 text-sm leading-5 text-muted-foreground">
          Read the Privacy policy for the full list. In short: your account
          details, your uploads, and basic site use.
        </p>
      </details>
    </div>
  )
}
