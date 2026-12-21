import { useEffect } from 'react'

import { SITE_NAME, SITE_TAGLINE } from '@/lib/constants'

const DEFAULT_DESCRIPTION =
  'Discover and share lecture notes, reviewers, and study guides. StudyNest helps students study smarter together.'

function setMeta(attribute, key, content) {
  if (!content) return
  let element = document.head.querySelector(`meta[${attribute}="${key}"]`)
  if (!element) {
    element = document.createElement('meta')
    element.setAttribute(attribute, key)
    document.head.appendChild(element)
  }
  element.setAttribute('content', content)
}

function removeMeta(attribute, key) {
  document.head.querySelector(`meta[${attribute}="${key}"]`)?.remove()
}

function limitText(value, maxLength) {
  const text = String(value || '').replace(/\s+/g, ' ').trim()
  if (text.length <= maxLength) return text
  return `${text.slice(0, maxLength - 1).trim()}…`
}

export function absoluteSiteUrl(pathname = '/') {
  const configured = (import.meta.env.VITE_SITE_URL || '').replace(/\/$/, '')
  const origin = configured || window.location.origin
  return new URL(pathname, `${origin}/`).href
}

export default function Seo({
  title,
  description = DEFAULT_DESCRIPTION,
  canonical,
  noindex = false,
  type = 'website',
  image,
  jsonLd,
}) {
  useEffect(() => {
    const fullTitle = limitText(
      title ? `${title} | ${SITE_NAME}` : `${SITE_NAME} — ${SITE_TAGLINE}`,
      60,
    )
    const metaDescription = limitText(description, 160)
    const pathname = canonical || window.location.pathname
    const canonicalUrl = absoluteSiteUrl(pathname)
    const imageUrl = absoluteSiteUrl(image || '/logo.png')

    document.title = fullTitle
    setMeta('name', 'description', metaDescription)
    setMeta('name', 'robots', noindex ? 'noindex, follow' : 'index, follow')
    setMeta('name', 'twitter:card', 'summary_large_image')
    setMeta('name', 'twitter:title', fullTitle)
    setMeta('name', 'twitter:description', metaDescription)
    setMeta('name', 'twitter:image', imageUrl)
    setMeta('property', 'og:site_name', SITE_NAME)
    setMeta('property', 'og:title', fullTitle)
    setMeta('property', 'og:description', metaDescription)
    setMeta('property', 'og:type', type)
    setMeta('property', 'og:url', canonicalUrl)
    setMeta('property', 'og:image', imageUrl)

    let canonicalLink = document.head.querySelector('link[rel="canonical"]')
    if (!canonicalLink) {
      canonicalLink = document.createElement('link')
      canonicalLink.setAttribute('rel', 'canonical')
      document.head.appendChild(canonicalLink)
    }
    canonicalLink.setAttribute('href', canonicalUrl)

    let script = document.getElementById('page-jsonld')
    if (jsonLd) {
      if (!script) {
        script = document.createElement('script')
        script.id = 'page-jsonld'
        script.type = 'application/ld+json'
        document.head.appendChild(script)
      }
      script.textContent = JSON.stringify(jsonLd)
    } else if (script) {
      script.remove()
    }

    return () => {
      removeMeta('name', 'robots')
    }
  }, [title, description, canonical, noindex, type, image, jsonLd])

  return null
}
