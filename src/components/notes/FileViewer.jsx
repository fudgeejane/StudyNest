import React, { useEffect, useRef, useState } from 'react'
import {
  Download,
  ExternalLink,
  RefreshCw,
} from 'lucide-react'
import mammoth from 'mammoth'
import DOMPurify from 'dompurify'
import { init as initPptx } from 'pptx-preview'
import { Document, Page, pdfjs } from 'react-pdf'
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import 'react-pdf/dist/Page/AnnotationLayer.css'
import 'react-pdf/dist/Page/TextLayer.css'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { getErrorMessage, getFileExtension } from '@/lib/utils'
import { fetchNoteFileBlob } from '@/services/api'

pdfjs.GlobalWorkerOptions.workerSrc = pdfWorker

const OFFICE_VIEWER = 'https://view.officeapps.live.com/op/embed.aspx?src='

function ViewerLoading({ label = 'Loading preview…' }) {
  return (
    <div role="status" aria-busy="true" className="min-h-[220px] rounded-md border bg-card p-5 sm:p-8">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="mx-auto max-w-3xl space-y-5">
        <Skeleton className="h-6 w-2/3" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
        <Skeleton className="h-4 w-4/5" />
        <div className="space-y-3 pt-4">
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-11/12" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      </div>
    </div>
  )
}

function ViewerMessage({ children, tone = 'muted' }) {
  return (
    <div
      className={`rounded-md border p-6 text-center text-sm ${
        tone === 'error'
          ? 'border-destructive/20 bg-destructive/5 text-destructive'
          : 'bg-muted/40 text-muted-foreground'
      }`}
    >
      {children}
    </div>
  )
}

function pdfErrorStatus(error) {
  if (typeof error?.status === 'number') return error.status
  const message = (error && error.message) || ''
  const statusMatch = message.match(/\((\d{3})\)/)
  if (statusMatch) return Number(statusMatch[1])
  if (/network|failed to fetch|ERR_/i.test(message)) return 0
  return null
}

/**
 * Extract all HTTP status codes mentioned in an error message (e.g. "404 (api) / 401 (direct)").
 */
function pdfErrorStatuses(error) {
  const message = (error && error.message) || ''
  const codes = [...message.matchAll(/\\((\\d{3})\\)/g)].map((m) => Number(m[1]))
  return codes.length > 0 ? codes : null
}

function useContainerWidth(ref) {
  const [width, setWidth] = useState(0)

  useEffect(() => {
    const node = ref.current
    if (!node || typeof ResizeObserver === 'undefined') return undefined

    const update = () => {
      const next = Math.floor(node.clientWidth)
      setWidth((current) => (current === next ? current : next))
    }

    update()
    const observer = new ResizeObserver(update)
    observer.observe(node)
    return () => observer.disconnect()
  }, [ref])

  return width
}

async function loadNoteBlob(note) {
  if (note?.id) {
    try {
      const blob = await fetchNoteFileBlob(note.id)
      return blob
    } catch (apiError) {
      // Fall back to the direct Cloudinary delivery URL when the API proxy
      // cannot serve the file (e.g. 404 from Cloudinary). This acts as an
      // alternative viewer source so the PDF can still be opened.
      if (note?.fileURL) {
        try {
          const response = await fetch(note.fileURL)
          if (!response.ok) throw new Error(`Could not load this file (${response.status}).`)
          return response.blob()
        } catch (directError) {
          // Include both statuses so the error UI can show helpful guidance
          // (e.g. API 404 + direct 401 means the Cloudinary asset is
          // authenticated and needs a signed server-side URL).
          const apiStatus = pdfErrorStatus(apiError)
          const directStatus = pdfErrorStatus(directError)
          const parts = []
          if (apiStatus) parts.push(`${apiStatus} (api)`)
          if (directStatus) parts.push(`${directStatus} (direct)`)
          throw new Error(
            `Could not load this file.${parts.length ? ` (${parts.join(' / ')})` : ''}`
          )
        }
      }
      throw apiError
    }
  }
  const response = await fetch(note.fileURL)
  if (!response.ok) throw new Error(`Could not load this file (${response.status}).`)
  return response.blob()
}

function PdfPreview({ note }) {
  const containerRef = useRef(null)
  const objectUrlRef = useRef('')
  const width = useContainerWidth(containerRef)
  const [file, setFile] = useState(null)
  const [numPages, setNumPages] = useState(0)
  const [loadError, setLoadError] = useState(null)
  const [retryKey, setRetryKey] = useState(0)
  const [actionError, setActionError] = useState('')
  const [busyAction, setBusyAction] = useState('')

  useEffect(() => {
    let active = true
    setLoadError(null)
    setFile(null)
    setNumPages(0)

    loadNoteBlob(note)
      .then((blob) => {
        if (!active) return
        const typed = blob.type?.includes('pdf') ? blob : new Blob([blob], { type: 'application/pdf' })
        const objectUrl = URL.createObjectURL(typed)
        if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current)
        objectUrlRef.current = objectUrl
        setFile(objectUrl)
      })
      .catch((error) => {
        if (active) setLoadError(error)
      })

    return () => {
      active = false
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current)
        objectUrlRef.current = ''
      }
    }
  }, [note?.id, note?.fileURL, retryKey])

  const handleRetry = () => {
    setLoadError(null)
    setActionError('')
    setRetryKey((current) => current + 1)
  }

  const handleDownload = async () => {
    if (!note?.id && note?.fileURL) {
      window.open(note.fileURL, '_blank', 'noopener,noreferrer')
      return
    }
    setBusyAction('download')
    setActionError('')
    try {
      const blob = await loadNoteBlob(note)
      const objectUrl = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = objectUrl
      anchor.download = note.fileName || 'note.pdf'
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000)
    } catch (error) {
      setActionError(getErrorMessage(error, 'Could not download this file.'))
    } finally {
      setBusyAction('')
    }
  }

  const renderErrorUI = (error = loadError) => {
    const status = pdfErrorStatus(error)
    const statuses = pdfErrorStatuses(error)
    let message = 'This PDF could not be loaded.'
    let hint = error?.message || ''
    // Combined failure: API proxy 404 + direct Cloudinary 401 means the asset
    // is authenticated and needs a signed server-side URL (Cloudinary credentials
    // may not be configured on the backend).
    if (statuses && statuses.includes(404) && statuses.includes(401)) {
      message = 'This PDF requires server-side access that is not configured.'
      hint = 'The Cloudinary asset is authenticated and the backend cannot generate a signed URL. Please contact your administrator to configure CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET in server/.env.'
    } else if (status === 401 || status === 403) {
      message = `You are not authorized to view this PDF (${status}).`
      hint = 'Your session may have expired. Retry, or sign in again.'
    } else if (status === 404) {
      message = 'This PDF could not be found (404).'
      hint = 'The file may have been deleted, or its public ID or delivery type is wrong.'
    } else if (status === 0) {
      message = 'Network error while loading the PDF.'
      hint = 'Check your connection and try again.'
    }
    return (
      <ViewerMessage tone="error">
        <p>{message}</p>
        {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
        {actionError ? <p className="mt-2 text-xs">{actionError}</p> : null}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <Button variant="outline" size="sm" onClick={handleRetry}>
            <RefreshCw className="mr-2 h-4 w-4" />
            Retry
          </Button>
          {note?.fileURL ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.open(note.fileURL, '_blank', 'noopener,noreferrer')}
            >
              <ExternalLink className="mr-2 h-4 w-4" />
              Open in browser
            </Button>
          ) : null}
          <Button variant="outline" size="sm" onClick={handleDownload} disabled={busyAction !== ''}>
            <Download className="mr-2 h-4 w-4" />
            {busyAction === 'download' ? 'Preparing…' : 'Download PDF'}
          </Button>
        </div>
      </ViewerMessage>
    )
  }

  return (
    <div ref={containerRef} className="w-full min-w-0">
      {loadError ? (
        renderErrorUI()
      ) : !file ? (
        <ViewerLoading label="Loading PDF…" />
      ) : (
        <div className="w-full min-w-0 space-y-3">
          <Document
            file={file}
            loading={<ViewerLoading label="Rendering PDF…" />}
            error={renderErrorUI()}
            onLoadSuccess={({ numPages: nextCount }) => {
              setNumPages(nextCount)
              setLoadError(null)
            }}
            onLoadError={(error) => setLoadError(error)}
            continuous
          >
            {width > 0 ? (
              <React.Fragment>
                {Array.from({ length: numPages }).map((_, i) => (
                  <Page
                    key={i}
                    pageNumber={i + 1}
                    width={width}
                    className="w-full max-w-full [&_canvas]:h-auto [&_canvas]:w-full"
                    renderAnnotationLayer
                    renderTextLayer
                  />
                ))}
              </React.Fragment>
            ) : null}
          </Document>

          {actionError ? <p className="text-center text-xs text-destructive">{actionError}</p> : null}
        </div>
      )}
    </div>
  )
}

const PPTX_NATIVE_WIDTH = 960

function PptxPreview({ note }) {
  const shellRef = useRef(null)
  const stageRef = useRef(null)
  const viewerRef = useRef(null)
  const width = useContainerWidth(shellRef)
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const [stageHeight, setStageHeight] = useState(Math.round(PPTX_NATIVE_WIDTH * 9 / 16))

  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return undefined

    let cancelled = false
    setStatus('loading')
    setError('')

    loadNoteBlob(note)
      .then((blob) => blob.arrayBuffer())
      .then(async (buffer) => {
        if (cancelled) return
        try {
          viewerRef.current?.destroy?.()
        } catch {
          /* Already torn down. */
        }
        stage.replaceChildren()
        const viewer = initPptx(stage, { width: PPTX_NATIVE_WIDTH, mode: 'list' })
        viewerRef.current = viewer
        await viewer.preview(buffer)
        if (cancelled) return
        const wrapper = stage.querySelector('.pptx-preview-wrapper')
        setStageHeight(wrapper?.scrollHeight || Math.round(PPTX_NATIVE_WIDTH * 9 / 16))
        setStatus('ready')
      })
      .catch((err) => {
        if (cancelled) return
        setError(getErrorMessage(err, 'This presentation could not be loaded.'))
        setStatus('error')
      })

    return () => {
      cancelled = true
      try {
        viewerRef.current?.destroy?.()
      } catch {
        /* Already torn down. */
      }
      viewerRef.current = null
    }
  }, [note?.id, note?.fileURL])

  const scale = width > 0 ? width / PPTX_NATIVE_WIDTH : 1
  const shellHeight = Math.round(stageHeight * scale)

  if (status === 'error') {
    return (
      <ViewerMessage tone="error">
        <span>{error}</span>
        <br />
        Use Download below to open the file on your device.
      </ViewerMessage>
    )
  }

  return (
    <div ref={shellRef} className="relative w-full min-w-0">
      {status === 'loading' ? <ViewerLoading label="Loading slides…" /> : null}
      <div
        className="w-full overflow-hidden"
        style={{ height: status === 'ready' ? shellHeight : 0 }}
      >
        <div
          ref={stageRef}
          className="file-viewer-pptx origin-top-left"
          style={{
            width: PPTX_NATIVE_WIDTH,
            transform: `scale(${scale})`,
          }}
        />
      </div>
    </div>
  )
}

/**
 * Preview surface for PDF (react-pdf), DOCX (mammoth), PPTX (pptx-preview),
 * TXT, and legacy DOC/PPT through Microsoft's Office viewer.
 */
export default function FileViewer({ note }) {
  const extension = getFileExtension(note?.fileName).toLowerCase()
  const [status, setStatus] = useState('ready')
  const [error, setError] = useState('')
  const [text, setText] = useState('')
  const [html, setHtml] = useState('')

  useEffect(() => {
    let active = true
    setError('')

    if (extension !== 'txt' && extension !== 'docx') {
      setStatus('ready')
      return undefined
    }

    setStatus('loading')
    loadNoteBlob(note)
      .then(async (blob) => {
        if (extension === 'txt') return blob.text()
        const buffer = await blob.arrayBuffer()
        const result = await mammoth.convertToHtml({ arrayBuffer: buffer })
        return DOMPurify.sanitize(result.value)
      })
      .then((value) => {
        if (!active) return
        if (extension === 'txt') setText(value)
        else setHtml(value)
        setStatus('ready')
      })
      .catch((err) => {
        if (!active) return
        setError(getErrorMessage(err, 'This file could not be loaded.'))
        setStatus('error')
      })

    return () => {
      active = false
    }
  }, [note?.id, note?.fileURL, extension])

  if (extension === 'pdf') {
    return <PdfPreview note={note} />
  }

  if (extension === 'pptx') {
    return <PptxPreview note={note} />
  }

  if (status === 'loading') return <ViewerLoading />

  if (status === 'error') {
    return (
      <ViewerMessage tone="error">
        <span>{error}</span>
        <br />
        Use Download below to open the file on your device.
      </ViewerMessage>
    )
  }

  if (extension === 'txt') {
    return (
      <pre className="max-h-[560px] overflow-auto whitespace-pre-wrap rounded-md border bg-card p-4 text-xs leading-relaxed text-foreground">
        {text}
      </pre>
    )
  }

  if (extension === 'docx') {
    return (
      <div
        className="viewer-document max-h-[560px] overflow-auto rounded-md border bg-card p-6 text-sm leading-relaxed"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    )
  }

  return (
    <div className="overflow-hidden rounded-md border bg-card">
      <iframe
        title={`Preview of ${note.fileName}`}
        src={`${OFFICE_VIEWER}${encodeURIComponent(note.fileURL)}`}
        className="h-[520px] w-full"
        loading="lazy"
        allowFullScreen
      />
    </div>
  )
}
