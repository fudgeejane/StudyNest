import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import './Loader.css'

export function Spinner({ className }) {
  return <Loader2 className={cn('h-5 w-5 animate-spin text-primary-ink', className)} aria-hidden="true" />
}

/** Full-page fallback while authentication or a route is loading. */
export default function PageLoader({ className }) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={cn('studynest-loader px-6', className)}
    >
      <img
        src="/logo.png"
        alt=""
        aria-hidden="true"
        width="200"
        height="200"
        className="studynest-loader__mascot"
      />
    
    </div>
  )
}
