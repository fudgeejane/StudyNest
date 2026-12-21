import { FileText, Presentation } from 'lucide-react'
import { cn, getFileExtension } from '@/lib/utils'

const TILE = 'border bg-background text-foreground'

const FILE_STYLES = {
  pdf: { label: 'PDF', tile: TILE, icon: FileText },
  doc: { label: 'DOC', tile: TILE, icon: FileText },
  docx: { label: 'DOCX', tile: TILE, icon: FileText },
  ppt: { label: 'PPT', tile: TILE, icon: Presentation },
  pptx: { label: 'PPTX', tile: TILE, icon: Presentation },
  txt: { label: 'TXT', tile: TILE, icon: FileText },
}

const FALLBACK = { label: 'FILE', tile: TILE, icon: FileText }

export function getFileStyle(extension) {
  return FILE_STYLES[(extension || '').toLowerCase()] || FALLBACK
}

/** Neutral tile showing a file's type, e.g. a "PDF" tile. */
export default function FileTypeIcon({ fileName = '', extension, size = 'md', className }) {
  const ext = extension || getFileExtension(fileName)
  const style = getFileStyle(ext)
  const Icon = style.icon

  return (
    <span
      className={cn(
        'flex shrink-0 flex-col items-center justify-center gap-0.5 rounded-lg font-medium',
        size === 'lg' ? 'h-16 w-16' : 'h-12 w-12',
        style.tile,
        className,
      )}
      aria-hidden="true"
    >
      <Icon className={size === 'lg' ? 'h-7 w-7' : 'h-5 w-5'} />
      <span className="text-[9px] uppercase leading-none tracking-wide">{style.label}</span>
    </span>
  )
}
