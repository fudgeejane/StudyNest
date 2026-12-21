import { motion } from 'framer-motion'
import { cn } from '@/lib/utils'

/** Subtle entrance/exit animation shared by every page. */
export default function PageTransition({ children, className }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
      className={cn('flex flex-1 flex-col', className)}
    >
      {children}
    </motion.div>
  )
}
