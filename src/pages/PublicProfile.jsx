import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { formatCount, getErrorMessage } from '@/lib/utils'
import PageTransition from '@/components/common/PageTransition'
import ErrorState from '@/components/common/ErrorState'
import UserAvatar from '@/components/common/UserAvatar'
import { fetchPublicProfile } from '@/services/api'
import { fetchNotesByUploaderId } from '@/services/notes'
import NoteGrid from '@/components/notes/NoteGrid'
import { Skeleton } from '@/components/ui/skeleton'
import Seo, { absoluteSiteUrl } from '@/components/common/Seo'

const SOCIAL_LINKS = {
  instagram: { label: 'Instagram', Icon: InstagramMark },
  facebook: { label: 'Facebook', Icon: FacebookMark },
  linkedin: { label: 'LinkedIn', Icon: LinkedInMark },
}

function InstagramMark({ className }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 24 24" fill="none">
      <rect x="3.5" y="3.5" width="17" height="17" rx="5" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="17.5" cy="6.7" r="1" fill="currentColor" />
    </svg>
  )
}

function FacebookMark({ className }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M13.6 21v-8h2.7l.4-3.1h-3.1v-2c0-.9.3-1.5 1.6-1.5h1.7V3.6c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.1H7.4V13h2.8v8h3.4Z" />
    </svg>
  )
}

function LinkedInMark({ className }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M5.3 9.1h3.1V19H5.3V9.1Zm1.6-4.6a1.8 1.8 0 1 1 0 3.6 1.8 1.8 0 0 1 0-3.6Zm4.3 4.6h3v1.4h.1c.4-.8 1.4-1.7 3-1.7 3.2 0 3.8 2.1 3.8 4.8V19H18v-4.8c0-1.1 0-2.6-1.6-2.6s-1.8 1.2-1.8 2.5V19h-3.1V9.1Z" />
    </svg>
  )
}

function ProfilePageSkeleton() {
  return (
    <div role="status" aria-busy="true" className="container max-w-6xl py-8 sm:py-12">
      <span className="sr-only">Loading profile…</span>
      <div aria-hidden="true" className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:items-start">
        <aside className="rounded-xl border bg-card p-5 sm:p-6">
          <div className="flex flex-col items-center">
            <Skeleton className="h-20 w-20 rounded-full" />
            <Skeleton className="mt-4 h-5 w-36" />
            <Skeleton className="mt-2 h-3 w-24" />
            <Skeleton className="mt-4 h-3 w-40" />
          </div>
          <div className="mt-5 grid grid-cols-3 gap-2 border-y py-4">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="flex flex-col items-center gap-1.5">
                <Skeleton className="h-5 w-8" />
                <Skeleton className="h-3 w-12" />
              </div>
            ))}
          </div>
          <div className="space-y-4 py-4">
            {Array.from({ length: 2 }).map((_, index) => (
              <div key={index} className="space-y-1.5">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-3 w-36" />
              </div>
            ))}
          </div>
          <div className="space-y-4 border-t pt-4">
            {Array.from({ length: 3 }).map((_, index) => (
              <Skeleton key={index} className="h-3 w-20" />
            ))}
          </div>
        </aside>
        <section>
          <Skeleton className="h-5 w-28" />
          <div className="mt-4 space-y-2.5">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="flex items-center justify-between gap-4 rounded-lg border bg-card p-4">
                <div className="min-w-0 flex-1 space-y-2">
                  <Skeleton className="h-4 w-2/5" />
                  <Skeleton className="h-3 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
                <Skeleton className="h-9 w-9 shrink-0 rounded-md" />
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}

export default function PublicProfile() {
  const { uid } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [profile, setProfile] = useState(null)
  const [notes, setNotes] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!uid) {
      setLoading(false)
      return
    }
    let active = true
    setLoading(true)
    setError('')
    setProfile(null)
    setNotes([])
    ;(async () => {
      try {
        const [profileData, notesData] = await Promise.all([
          fetchPublicProfile(uid),
          fetchNotesByUploaderId(uid),
        ])
        if (!active) return
        setProfile(profileData || null)
        setNotes(notesData || [])
      } catch (err) {
        if (active) setError(getErrorMessage(err, 'Could not load this profile.'))
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [uid])

  if (loading) {
    return (
      <PageTransition>
        <ProfilePageSkeleton />
      </PageTransition>
    )
  }

  if (error || !profile) {
    return (
      <PageTransition>
        <ErrorState
          title="Profile not found"
          message={
            error || "This profile doesn't exist or hasn't verified their email yet."
          }
          onRetry={() => navigate('/home')}
        />
      </PageTransition>
    )
  }

  const totalViews = notes.reduce((sum, note) => sum + (note.viewCount || 0), 0)
  const totalDownloads = notes.reduce((sum, note) => sum + (note.downloads || 0), 0)
  const previewSocials = Object.entries(profile.socials || {}).filter(
    ([platform, url]) => SOCIAL_LINKS[platform] && /^https?:\/\/\S+$/i.test(url || ''),
  )

  return (
    <>
      <Seo
        title={`${profile.displayName}'s Notes`}
        description={`${profile.displayName} shares lecture notes and study guides on StudyNest. Browse ${notes.length} shared note${notes.length === 1 ? '' : 's'}.`}
        canonical={`/profile/${uid}`}
        type="profile"
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'ProfilePage',
          mainEntity: {
            '@type': 'Person',
            name: profile.displayName,
            description: profile.bio || undefined,
            url: absoluteSiteUrl(`/profile/${uid}`),
          },
        }}
      />
      <PageTransition>
        <div className="container min-h-[100vh] max-w-6xl py-8 sm:py-12">
          <div className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)] lg:items-start">
            <aside className="rounded-xl border bg-card p-5 sm:p-6">
              <div className="flex flex-col items-center text-center">
                <UserAvatar
                  name={profile.displayName}
                  src={profile.photoURL}
                  className="h-20 w-20 text-2xl"
                />
                <h1 className="mt-3 break-words font-display font-medium tracking-tight">
                  {profile.displayName}
                </h1>
               
              </div>

              <div className="mt-5 grid grid-cols-3 gap-2 border-y py-4 text-center">
                {[
                  ['Notes', notes.length],
                  ['Views', totalViews],
                  ['Downloads', totalDownloads],
                ].map(([label, count]) => (
                  <div key={label} className="min-w-0">
                    <p className="font-display text-lg font-bold">{formatCount(count)}</p>
                    <p className="text-[11px] text-muted-foreground">{label}</p>
                  </div>
                ))}
              </div>

              <div className="space-y-4 pb-4 border-b">
                 {profile.bio ? (
                  <p className="mt-4 whitespace-pre-line text-left text-sm leading-relaxed text-muted-foreground">
                    {profile.bio}
                  </p>
                ) : null}
                </div>

              {profile.school || profile.schoolLevel ? (
                <dl className="space-y-3 py-4">
                  {profile.school ? (
                    <div>
                      <dt className="text-[11px] text-muted-foreground">School</dt>
                      <dd className="break-words text-sm font-medium">{profile.school}</dd>
                    </div>
                  ) : null}
                  {profile.schoolLevel ? (
                    <div>
                      <dt className="text-[11px] text-muted-foreground">School level attainment</dt>
                      <dd className="break-words text-sm font-medium">{profile.schoolLevel}</dd>
                    </div>
                  ) : null}
                </dl>
              ) : null}

              {previewSocials.length > 0 ? (
                <nav
                  aria-label={`${profile.displayName}'s social links`}
                  className={`space-y-1 ${profile.school || profile.schoolLevel ? 'border-t pt-3' : ''}`}
                >
                  {previewSocials.map(([platform, url]) => {
                    const { label, Icon } = SOCIAL_LINKS[platform]
                    return (
                      <a
                        key={platform}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 rounded-md px-2 py-2 text-sm text-primary-ink transition-colors hover:bg-primary/5 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        {label}
                      </a>
                    )
                  })}
                </nav>
              ) : null}
            </aside>

            <section className="min-w-0">
              <h2 className="font-display text-base font-bold">Shared notes</h2>
              <div className="mt-4">
                <NoteGrid
                  notes={notes}
                  loading={false}
                  emptyState={
                    <div className="flex h-48 flex-col items-center justify-center rounded-lg border border-dashed bg-muted/50 p-8 text-center">
                      <p className="text-sm text-muted-foreground">No shared notes yet.</p>
                    </div>
                  }
                  className="!grid-cols-1"
                  user={user}
                  compact
                />
              </div>
            </section>
          </div>
        </div>
      </PageTransition>
    </>
  )
}
