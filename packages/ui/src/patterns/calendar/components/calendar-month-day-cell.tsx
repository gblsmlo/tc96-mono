'use client'

import { CollisionPriority } from '@dnd-kit/abstract'
import { pointerIntersection } from '@dnd-kit/collision'
import { useDroppable } from '@dnd-kit/react'
import { calendarDateKey } from '@tc96/ui/helpers/calendar-date'
import { Popover, PopoverClose, PopoverPopup, PopoverTrigger } from '@tc96/ui/popover'
import { cn } from '@tc96/ui/lib/cn'
import type { ReactNode } from 'react'
import { useId } from 'react'
import type { CalendarItemSegment } from '../lib/calendar-layout'
import { createCalendarDropId } from '../lib/drag-and-drop'
import type { CalendarDay } from '../types'
import { CalendarItemSkeleton } from './calendar-item-skeleton'

export interface CalendarMonthDayCellProps<TRecord> {
  date: CalendarDay
  dayLabel: string
  dropEnabled: boolean
  isOutsideMonth: boolean
  isToday: boolean
  loading: boolean
  loadingLabel?: string
  maxVisibleRecords: number
  onDaySelect?: (date: CalendarDay) => void
  overflowLabel: (hiddenCount: number) => string
  renderSegment: (segment: CalendarItemSegment<TRecord>) => ReactNode
  segments: readonly CalendarItemSegment<TRecord>[]
  showSkeleton: boolean
}

export function CalendarMonthDayCell<TRecord>({
  date,
  dayLabel,
  dropEnabled,
  isOutsideMonth,
  isToday,
  loading,
  loadingLabel,
  maxVisibleRecords,
  onDaySelect,
  overflowLabel,
  renderSegment,
  segments,
  showSkeleton,
}: CalendarMonthDayCellProps<TRecord>) {
  const instanceId = useId()
  const dateKey = calendarDateKey(date)
  const { isDropTarget, ref } = useDroppable({
    accept: ['calendar-item', 'calendar-item-all-day'],
    collisionDetector: pointerIntersection,
    collisionPriority: CollisionPriority.Lowest,
    data: { dateKey, type: 'day' },
    disabled: !dropEnabled,
    id: createCalendarDropId('day', dateKey, instanceId),
    type: 'calendar-day',
  })
  const visibleSegments = loading ? [] : segments.slice(0, maxVisibleRecords)
  const hiddenSegments = loading ? [] : segments.slice(maxVisibleRecords)
  const hiddenCount = hiddenSegments.length

  return (
    <div
      className={cn(
        'flex min-h-24 min-w-0 flex-col gap-1 p-1.5',
        isOutsideMonth && 'text-muted-foreground',
        isDropTarget ? 'bg-accent/40 ring-1 ring-ring ring-inset' : isOutsideMonth ? 'bg-muted/30' : 'bg-background',
      )}
      data-calendar-date={dateKey}
      data-outside-month={isOutsideMonth ? '' : undefined}
      data-today={isToday ? '' : undefined}
      ref={ref}
    >
      <span
        aria-hidden="true"
        className={cn(
          'flex size-6 items-center justify-center rounded-full text-xs tabular-nums',
          isToday && 'bg-primary font-semibold text-primary-foreground',
        )}
      >
        {date.day}
      </span>

      {showSkeleton ? <CalendarItemSkeleton {...(loadingLabel ? { label: loadingLabel } : {})} /> : null}

      {visibleSegments.map((segment) => (
        <div className="min-w-0" key={segment.recordKey}>
          {renderSegment(segment)}
        </div>
      ))}

      {hiddenCount > 0 ? (
        <Popover>
          <PopoverTrigger
            aria-label={`Mostrar mais ${hiddenCount} ${hiddenCount === 1 ? 'item' : 'itens'} de ${dayLabel}`}
            className="min-h-6 self-start rounded-sm px-1.5 text-muted-foreground text-xs outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-popup-open:text-foreground"
          >
            {overflowLabel(hiddenCount)}
          </PopoverTrigger>
          <PopoverPopup align="start" aria-label={dayLabel} className="w-72">
            <div className="flex flex-col gap-2">
              {onDaySelect ? (
                <PopoverClose
                  aria-label={`Mostrar todos os ${segments.length} itens de ${dayLabel}`}
                  className="self-start rounded-sm text-start font-medium text-sm outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                  onClick={() => onDaySelect(date)}
                >
                  {dayLabel}
                </PopoverClose>
              ) : (
                <p className="font-medium text-sm">{dayLabel}</p>
              )}
              <ul className="flex flex-col gap-1">
                {hiddenSegments.map((segment) => (
                  <li className="min-w-0" key={segment.recordKey}>
                    {renderSegment(segment)}
                  </li>
                ))}
              </ul>
            </div>
          </PopoverPopup>
        </Popover>
      ) : null}
    </div>
  )
}
