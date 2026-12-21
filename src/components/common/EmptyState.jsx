import { motion } from 'framer-motion'
import { cn } from '@/lib/utils'

/**
 * Friendly empty state.
 * `icon` is any Lucide icon component, `action` is usually a <Button asChild>.
 */
export default function EmptyState({ icon: Icon, title, description, action, className }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={cn(
        'flex flex-col items-center justify-center rounded-lg border border-dashed px-6 py-16 text-center',
        className,
      )}
    >
      {Icon ? <Icon className="mb-4 h-7 w-7 text-muted-foreground" strokeWidth={1.5} /> : null}
      <h3 className="font-display text-base font-semibold text-foreground">{title}</h3>
      {description ? (
        <p className="mt-1.5 max-w-md text-sm leading-relaxed text-muted-foreground">{description}</p>
      ) : null}
      {action ? <div className="mt-6">{action}</div> : null}
    </motion.div>
  )
}
