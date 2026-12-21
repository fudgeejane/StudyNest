import { Link } from 'react-router-dom'
import { cn } from '@/lib/utils'

export default function Logo({ className, to = '/', onClick }) {
  return (
    <Link
      to={to}
      onClick={onClick}
      aria-label="StudyNest home"
      className={cn('group inline-flex items-center gap-2.5 rounded-lg', className)}
    >
      <img
        src="/logo.png"
        alt=""
        width="40"
        height="40"
        className="h-10 w-10 shrink-0 object-contain transition-transform duration-200 group-hover:-rotate-6"
      />
      <span className="font-display text-lg font-semibold tracking-tight text-foreground">
        StudyNest
      </span>
    </Link>
  )
}
