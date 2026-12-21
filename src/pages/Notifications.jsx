import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef } from 'react'
import {
  BadgeCheck,
  BellOff,
  Check,
  Info,
  PartyPopper,
  ShieldCheck,
  UploadCloud,
} from 'lucide-react'
import { toast } from 'sonner'
import { useNotifications } from '@/hooks/useNotifications'
import { cn, formatDate, formatRelativeTime, getErrorMessage } from '@/lib/utils'
import PageTransition from '@/components/common/PageTransition'
import EmptyState from '@/components/common/EmptyState'
import ErrorState from '@/components/common/ErrorState'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'

const TYPE_ICONS = {
  welcome: PartyPopper,
  upload: UploadCloud,
  approval: BadgeCheck,
  account: ShieldCheck,
  info: Info,
}

function NotificationSkeleton() {
  return (
    <div className="flex gap-4 rounded-lg border bg-card p-5">
      <Skeleton className="h-5 w-5 shrink-0 rounded-md" />
      <div className="flex-1 space-y-2.5">
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="h-3.5 w-full" />
        <Skeleton className="h-3.5 w-2/3" />
        <Skeleton className="h-7 w-28" />
      </div>
    </div>
  )
}

export default function Notifications() {
  const { notifications, loading, error, markAllRead } = useNotifications()
  const hasAutoRead = useRef(false)

  // Opening this page marks every notification as read (once per visit).
  useEffect(() => {
    if (hasAutoRead.current) return
    if (loading || error || notifications.length === 0) return
    if (notifications.every((item) => item.isRead)) return
    hasAutoRead.current = true
    markAllRead().catch(() => {})
  }, [loading, error, notifications, markAllRead])

  const handleOpen = async (item) => {
    if (item.isRead) return
    try {
      await markAllRead()
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not update the notifications.'))
    }
  }

  return (
    <PageTransition>
      <div className="container max-w-3xl py-8 sm:py-12 min-h-[100vh]">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
              Notifications
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground sm:text-base">
              Updates about your uploads, your account, and everything happening in your nest.
            </p>
          </div>
        </div>

        <div className="mt-8">
          {loading ? (
            <div className="space-y-3">
              {[0, 1, 2].map((index) => (
                <NotificationSkeleton key={index} />
              ))}
            </div>
          ) : error ? (
            <ErrorState title="Couldn’t load notifications" message={error} />
          ) : notifications.length === 0 ? (
            <EmptyState
              icon={BellOff}
              title="No notifications yet"
              description="When you upload notes or update your account, we’ll keep you posted here. New welcome notifications appear as soon as you register."
            />
          ) : (
            <ul className="space-y-3">
              <AnimatePresence initial={false}>
                {notifications.map((item) => {
                  const Icon = TYPE_ICONS[item.type] || TYPE_ICONS.info
                  return (
                    <motion.li
                      key={item.id}
                      layout
                      onClick={() => handleOpen(item)}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: -14 }}
                      transition={{ duration: 0.2 }}
                      className={cn(
                        'flex gap-4 rounded-lg border bg-card p-4 transition-colors sm:p-5',
                        !item.isRead && 'border-primary/40',
                      )}
                    >
                      <Icon
                        className={cn(
                          'mt-0.5 h-5 w-5 shrink-0',
                          item.isRead ? 'text-muted-foreground' : 'text-primary-ink',
                        )}
                        strokeWidth={1.75}
                      />

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                          <p className="flex items-center gap-2 font-semibold text-foreground">
                            {item.title}
                            {!item.isRead ? (
                              <span
                                className="h-2 w-2 shrink-0 rounded-full bg-primary"
                                aria-label="Unread"
                              />
                            ) : null}
                          </p>
                          <span
                            className="whitespace-nowrap text-[11px] text-muted-foreground"
                            title={formatDate(item.createdAt)}
                          >
                            {formatRelativeTime(item.createdAt)}
                          </span>
                        </div>

                        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                          {item.message}
                        </p>

                        {!item.isRead ? (
                          <div className="mt-3 flex flex-wrap items-center gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-8 px-2.5 text-xs"
                              onClick={(event) => {
                                event.stopPropagation()
                                handleOpen(item)
                              }}
                            >
                              <Check />
                              Mark as read
                            </Button>
                          </div>
                        ) : null}
                      </div>
                    </motion.li>
                  )
                })}
              </AnimatePresence>
            </ul>
          )}
        </div>
      </div>
    </PageTransition>
  )
}
