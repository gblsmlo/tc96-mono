import { cn } from '@tc96/ui/lib/cn'
import type * as React from 'react'
import type { RecordPreviewBodyProps } from '../../core'

/** Stacks the groups of a record preview in a column. It carries `data-slot="record-preview-body"`. */
export function RecordPreviewBody({ children, className }: Readonly<RecordPreviewBodyProps>): React.ReactElement {
  return (
    <div className={cn('flex flex-col gap-4', className)} data-slot="record-preview-body">
      {children}
    </div>
  )
}
