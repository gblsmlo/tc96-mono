'use client'

import { CollisionPriority } from '@dnd-kit/abstract'
import { pointerIntersection } from '@dnd-kit/collision'
import { useDroppable } from '@dnd-kit/react'
import { calendarDateKey } from '@tc96/ui/helpers/calendar-date'
import { cn } from '@tc96/ui/lib/cn'
import type { ReactNode } from 'react'
import { useId } from 'react'
import type { CalendarItemSegment } from '../lib/calendar-layout'
import { createCalendarDropId } from '../lib/drag-and-drop'
import type { CalendarDay } from '../types'

/** Props of `CalendarAllDayCell`. */
export interface CalendarAllDayCellProps<TRecord> {
  /** Day the cell stands for. */
  date: CalendarDay
  /** Whether all-day items can be dropped on the cell. */
  dropEnabled: boolean
  /** Renders one segment, usually a `CalendarEventChip`. */
  renderSegment: (segment: CalendarItemSegment<TRecord>) => ReactNode
  /** Segments of the day to stack in the cell. */
  segments: readonly CalendarItemSegment<TRecord>[]
}

/** One day cell of the time grid's all-day strip; a drop target for all-day items. */
export function CalendarAllDayCell<TRecord>({
  date,
  dropEnabled,
  renderSegment,
  segments,
}: CalendarAllDayCellProps<TRecord>) {
  const instanceId = useId()
  const dateKey = calendarDateKey(date)
  const { isDropTarget, ref } = useDroppable({
    accept: 'calendar-item-all-day',
    collisionDetector: pointerIntersection,
    collisionPriority: CollisionPriority.Lowest,
    data: { dateKey, type: 'all-day' },
    disabled: !dropEnabled,
    id: createCalendarDropId('all-day', dateKey, instanceId),
    type: 'calendar-all-day',
  })

  return (
    <div
      className={cn(
        'flex min-h-7 min-w-0 flex-col gap-0.5 border-border/80 border-s p-0.5',
        isDropTarget && 'bg-accent/40',
      )}
      data-calendar-all-day-date={dateKey}
      ref={ref}
    >
      {segments.map((segment) => (
        <div className="min-w-0" key={segment.recordKey}>
          {renderSegment(segment)}
        </div>
      ))}
    </div>
  )
}
