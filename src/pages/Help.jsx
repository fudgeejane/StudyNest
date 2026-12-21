import { Link } from 'react-router-dom'
import PageTransition from '@/components/common/PageTransition'
import FaqList from '@/components/legal/FaqList'
import { Button } from '@/components/ui/button'

export default function Help() {
  return (
    <PageTransition>
      <div className="container max-w-3xl py-8 sm:py-12 min-h-[100vh]">
        <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
          Help center
        </h1>
        <p className="my-2.5 text-sm leading-relaxed text-muted-foreground sm:text-base">
          Answers to common questions about StudyNest.
        </p>
        <FaqList />
        <div className="mt-8 flex flex-col gap-2 sm:flex-row sm:items-center">
          <p className="text-sm leading-relaxed text-muted-foreground">
            Still need help?{' '}
            <Button asChild variant="link" size="sm" className="p-0 leading-[1.5]">
              <Link to="/contact">Contact us</Link>
            </Button>
          </p>
        </div>
      </div>
    </PageTransition>
  )
}
