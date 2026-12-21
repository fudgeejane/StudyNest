import { Link } from 'react-router-dom'
import { BookOpen, House } from 'lucide-react'
import PageTransition from '@/components/common/PageTransition'
import { Button } from '@/components/ui/button'

export default function NotFound() {
  return (
    <PageTransition>
      <div className="container flex min-h-[100vh] flex-col items-center justify-center py-16 text-center">
        <p className="font-display text-7xl font-semibold tracking-tight sm:text-8xl">
          404
        </p>
        <h1 className="mt-4 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
          This page took a study break
        </h1>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground sm:text-base">
          The page you’re looking for doesn’t exist or may have been moved. Let’s get you back to the
          notes that matter.
        </p>
        <div className="mt-8 flex flex-col gap-2.5 sm:flex-row">
          <Button asChild size="lg">
            <Link to="/">
              <House />
              Back to home
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link to="/home">
              <BookOpen />
              Browse notes
            </Link>
          </Button>
        </div>
      </div>
    </PageTransition>
  )
}
