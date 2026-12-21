import { useId, useRef, useState } from 'react'
import { CloudUpload, FileCheck2, Trash2, UploadCloud } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import FileTypeIcon from './FileTypeIcon'
import { ACCEPTED_FILE_EXTENSIONS, FILE_ACCEPT, MAX_FILE_SIZE_LABEL } from '@/lib/constants'
import { cn, formatBytes } from '@/lib/utils'

/**
 * Drag-and-drop file picker with a selected-file preview and upload progress.
 * Validation lives in the parent so errors can be shown consistently.
 */
export default function FileDropzone({
  file,
  onFileChange,
  error,
  disabled = false,
  uploading = false,
  progress = 0,
}) {
  const inputRef = useRef(null)
  const [dragging, setDragging] = useState(false)
  const inputId = useId()
  const errorId = `${inputId}-error`

  const openPicker = () => {
    if (!disabled && !uploading) inputRef.current?.click()
  }

  const handleFiles = (fileList) => {
    const picked = fileList?.[0]
    if (picked) onFileChange(picked)
  }

  const handleDrop = (event) => {
    event.preventDefault()
    setDragging(false)
    if (disabled || uploading) return
    handleFiles(event.dataTransfer.files)
  }

  const handleRemove = (event) => {
    event.stopPropagation()
    onFileChange(null)
    if (inputRef.current) inputRef.current.value = ''
  }

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={FILE_ACCEPT}
        className="sr-only"
        disabled={disabled || uploading}
        onChange={(event) => {
          handleFiles(event.target.files)
          // Allow picking the same file again after removing it.
          event.target.value = ''
        }}
        aria-describedby={error ? errorId : undefined}
      />

      {file ? (
        <div
          className={cn(
            'rounded-lg border bg-card p-4 sm:p-5',
            error ? 'border-destructive/60' : 'border-border',
          )}
        >
          <div className="flex items-center gap-4">
            <FileTypeIcon fileName={file.name} size="lg" />
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-foreground">
                <FileCheck2 className="h-4 w-4 shrink-0 text-foreground" />
                <span className="truncate">{file.name}</span>
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {formatBytes(file.size)} · {uploading ? 'Uploading…' : 'Ready to upload'}
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={handleRemove}
              disabled={uploading}
              aria-label="Remove selected file"
              className="text-muted-foreground hover:text-destructive"
            >
              <Trash2 />
            </Button>
          </div>

          {uploading ? (
            <div className="mt-4 space-y-2">
              <Progress value={progress} aria-label="Upload progress" />
              <p className="text-right text-xs font-medium text-muted-foreground">{progress}%</p>
            </div>
          ) : (
            <button
              type="button"
              onClick={openPicker}
              disabled={disabled}
              className="mt-3 text-xs font-semibold text-primary-ink underline-offset-4 hover:underline disabled:opacity-50"
            >
              Choose a different file
            </button>
          )}
        </div>
      ) : (
        <div
          role="button"
          tabIndex={disabled ? -1 : 0}
          onClick={openPicker}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault()
              openPicker()
            }
          }}
          onDragOver={(event) => {
            event.preventDefault()
            if (!disabled) setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          aria-disabled={disabled}
          aria-describedby={error ? errorId : undefined}
          className={cn(
            'flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed px-6 py-12 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
            dragging
              ? 'border-primary bg-primary/5'
              : 'border-input hover:border-primary/50 hover:bg-accent/40',
            error && 'border-destructive/60',
            disabled && 'pointer-events-none opacity-60',
          )}
        >
          <span className="mb-3 text-primary-ink">
            {dragging ? (
              <UploadCloud className="h-6 w-6" strokeWidth={1.5} />
            ) : (
              <CloudUpload className="h-6 w-6" strokeWidth={1.5} />
            )}
          </span>
          <p className="text-sm font-medium text-foreground">
            {dragging ? 'Drop your file here' : 'Drag & drop your file here, or click to browse'}
          </p>
          <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-muted-foreground">
            {ACCEPTED_FILE_EXTENSIONS.map((ext) => ext.toUpperCase()).join(', ')} · up to{' '}
            {MAX_FILE_SIZE_LABEL}
          </p>
        </div>
      )}

      {error ? (
        <p id={errorId} role="alert" className="text-xs font-medium text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  )
}
