import { cn } from '@tc96/ui/lib/cn'
import type * as React from 'react'
import type { RecordPreviewCoverProps } from '../../core'

/** A 16:9 image of the record, or a fixed box with `fallback` when there is no `src`. Extra attributes go to the root, which carries `data-slot="record-preview-cover"`. */
export function RecordPreviewCover({
  alt,
  className,
  fallback,
  src,
  ...props
}: Readonly<RecordPreviewCoverProps>): React.ReactElement {
  return (
    <div
      className={cn(
        'flex items-center justify-center overflow-hidden rounded-lg bg-muted',
        src ? 'aspect-video' : 'h-28',
        className,
      )}
      data-slot="record-preview-cover"
      {...props}
    >
      {src ? <img alt={alt} className="size-full object-cover" src={src} /> : fallback}
    </div>
  )
}
