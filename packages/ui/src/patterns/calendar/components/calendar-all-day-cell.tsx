'use client'

import { CollisionPriority } from '@dnd-kit/abstract'
import { pointerIntersection } from '@dnd-kit/collision'
import { useDroppable } from '@dnd-kit/react'
import { calendarDateKey } from '@tc96/ui/helpers/calendar-date'
import type { ReactNode } from 'react'
import { useId } from 'react'
import type { CalendarItemSegment } from '../lib/calendar-layout'
import { createCalendarDropId } from '../lib/drag-and-drop'
import type { CalendarDate } from '../types'
import { CalendarAllDayCellFrame } from './calendar-time-grid-frame'

/** Props of `CalendarAllDayCell`. */
export interface CalendarAllDayCellProps<TRecord> {
  /** Day the cell stands for. */
  date: CalendarDate
  /** Whether all-day items can be dropped on the cell. */
  dropEnabled: boolean
  /** Renders one segment, usually a `EventChip`. */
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
    <CalendarAllDayCellFrame cellRef={ref} date={date} isDropTarget={isDropTarget}>
      {segments.map((segment) => (
        <div className="min-w-0" key={segment.recordKey}>
          {renderSegment(segment)}
        </div>
      ))}
    </CalendarAllDayCellFrame>
  )
}
