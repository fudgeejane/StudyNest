import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { cn } from '@/lib/utils'

/** Avatar with a graceful initials fallback. */
export default function UserAvatar({ name = '', src = '', className }) {
  const isInvalidLocalAvatar =
    /^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?(?:\/|$)/i.test(src) ||
    /(?:^|\/)assets\/pfp2\.jpg(?:[?#]|$)/i.test(src)
  const avatarSrc = isInvalidLocalAvatar ? '/defaultpfp.png' : src || '/defaultpfp.png'

  return (
    <Avatar className={cn('border border-border/60', className)}>
      <AvatarImage
        src={avatarSrc}
        alt={name ? `${name}'s avatar` : 'User avatar'}
        referrerPolicy="no-referrer"
        width="64"
        height="64"
        loading="lazy"
      />
      <AvatarFallback aria-label={name || 'User'}>
        <img src="/defaultpfp.png" alt="" className="h-full w-full object-cover" />
      </AvatarFallback>
    </Avatar>
  )
}
