import { viewStatusLabels } from '@tc96/ui/lib/vocabulary'
import { Skeleton } from '@tc96/ui/skeleton'
import { cn } from '@tc96/ui/lib/cn'
import type { ReactElement } from 'react'

/** Props of `CalendarItemSkeleton`. */
export interface CalendarItemSkeletonProps {
  /** Extra classes for the skeleton. */
  className?: string
  /** `chip` is a single row; `block` fills its container in a column. Defaults to `chip`. */
  display?: 'block' | 'chip'
  /** Accessible name. Defaults to `viewStatusLabels.loadingAppointment`. */
  label?: string
}

/** Placeholder for a calendar item while data loads, announced as busy. */
export function CalendarItemSkeleton({
  className,
  display = 'chip',
  label = viewStatusLabels.loadingAppointment,
}: CalendarItemSkeletonProps): ReactElement {
  return (
    <output
      aria-busy="true"
      aria-label={label}
      className={cn(
        'pointer-events-none flex min-w-0 select-none gap-1 overflow-hidden rounded-md border-s-2 border-s-muted-foreground/20 bg-muted/40',
        display === 'block' ? 'h-full w-full flex-col px-2 py-1' : 'px-1.5 py-0.5',
        className,
      )}
      data-slot="calendar-item-skeleton"
    >
      <Skeleton aria-hidden="true" className="h-4 w-8 shrink-0" />
      <Skeleton aria-hidden="true" className="h-4 w-2/3" />
    </output>
  )
}
