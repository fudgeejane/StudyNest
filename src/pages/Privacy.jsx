import PageTransition from '@/components/common/PageTransition'
import PrivacyPolicy from '@/components/legal/DataPractices'
import { Button } from '@/components/ui/button'

export default function Privacy() {
  return (
    <PageTransition>
      <div className="container max-w-3xl py-8 sm:py-12 min-h-[100vh]">
        <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
          Privacy policy
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground sm:text-base">
          How StudyNest collects, uses, and protects your data.
        </p>
        <PrivacyPolicy />
        <div className="mt-8 flex flex-col gap-2 sm:flex-row sm:items-center">
          <Button asChild size="sm">
            <a href="mailto:hello@studynest.example">Email us</a>
          </Button>
          <Button asChild variant="outline" size="sm">
            <a href="/contact">Contact us</a>
          </Button>
        </div>
      </div>
    </PageTransition>
  )
}
