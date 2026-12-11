import { Separator } from '@tc96/ui/separator'
import { cn } from '@tc96/ui/lib/cn'
import type { ReactElement } from 'react'
import type { RecordGroupDividerProps } from '../../core'

/** A line between the children of a `RecordGroup`. */
export function RecordGroupDivider({ className }: Readonly<RecordGroupDividerProps>): ReactElement {
  return <Separator className={cn('my-1', className)} data-record-group-divider="" />
}
