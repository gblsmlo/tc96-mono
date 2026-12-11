'use client'

import { CollisionPriority } from '@dnd-kit/abstract'
import { pointerIntersection } from '@dnd-kit/collision'
import { useDroppable } from '@dnd-kit/react'
import { calendarDateKey } from '@tc96/ui/helpers/calendar-date'
import { cn } from '@tc96/ui/lib/cn'
import type { MouseEvent, PointerEvent, ReactNode } from 'react'
import { useId, useRef } from 'react'
import type { CalendarItemSegment, TimeGridLane } from '../lib/calendar-layout'
import { timeGridPosition } from '../lib/calendar-layout'
import { createCalendarDropId } from '../lib/drag-and-drop'
import { slotFromOffset } from '../lib/slot'
import type { CalendarDay, CalendarSlot } from '../types'
import { CalendarItemSkeleton } from './calendar-item-skeleton'

/** Props of `CalendarDayColumn`. */
export interface CalendarDayColumnProps<TRecord> {
  /** Day the column stands for. */
  date: CalendarDay
  /** Whether timed items can be dropped on the column. */
  dropEnabled: boolean
  /** Screen-reader heading of the column. */
  headingLabel: string
  /** Marks the column as today and shows the "now" line in it. */
  isToday: boolean
  /** Lane of each overlapping segment by record key, to split the column width. */
  lanes: ReadonlyMap<string, TimeGridLane>
  /** Shows one skeleton instead of the segments. */
  loading: boolean
  /** Accessible name of the skeleton. */
  loadingLabel?: string
  /** Minutos do instante corrente no fuso — posiciona a linha "agora". */
  nowMinutes: number | null
  /** Called when the bare column is clicked; without it the column has no click handler. */
  onSlotSelect?: (slot: CalendarSlot) => void
  /** Renders one segment, usually a `CalendarEventChip` with `display="block"`. */
  renderSegment: (segment: CalendarItemSegment<TRecord>) => ReactNode
  /** Timed segments of the day. */
  segments: readonly CalendarItemSegment<TRecord>[]
  /** Minutes the selected slot snaps to. Defaults to 15. */
  snapMinutes?: number
}

/** One day column of the time grid: hour lines, positioned segments, the "now" line and slot selection. */
export function CalendarDayColumn<TRecord>({
  date,
  dropEnabled,
  headingLabel,
  isToday,
  lanes,
  loading,
  loadingLabel,
  nowMinutes,
  onSlotSelect,
  renderSegment,
  segments,
  snapMinutes = 15,
}: CalendarDayColumnProps<TRecord>) {
  const instanceId = useId()
  const titleId = `calendar-day-column-title-${instanceId}`
  const dateKey = calendarDateKey(date)
  const { isDropTarget, ref } = useDroppable({
    accept: 'calendar-item',
    collisionDetector: pointerIntersection,
    collisionPriority: CollisionPriority.Lowest,
    data: { dateKey, type: 'time-column' },
    disabled: !dropEnabled,
    id: createCalendarDropId('time-column', dateKey, instanceId),
    type: 'calendar-time-column',
  })

  const pressedOnSlot = useRef(false)
  const selectSlot = onSlotSelect
    ? {
        onClick: (event: MouseEvent<HTMLDivElement>) => {
          const pressed = pressedOnSlot.current
          pressedOnSlot.current = false
          if (!pressed || event.target !== event.currentTarget) return

          const rect = event.currentTarget.getBoundingClientRect()
          onSlotSelect({
            day: date,
            ...slotFromOffset({
              height: rect.height,
              offsetY: event.clientY - rect.top,
              snapMinutes,
            }),
          })
        },
        onPointerDown: (event: PointerEvent<HTMLDivElement>) => {
          pressedOnSlot.current = event.target === event.currentTarget
        },
      }
    : {}

  return (
    <section aria-labelledby={titleId} className="relative min-w-0 border-border/80 border-s">
      <h3 className="sr-only" id={titleId}>
        {headingLabel}
      </h3>
      <div
        className={cn(
          // Linhas de hora por gradiente repetido: sem 24 spans por coluna e
          // sem medir o container.
          'absolute inset-0 bg-[repeating-linear-gradient(to_bottom,var(--border)_0,var(--border)_1px,transparent_1px,transparent_calc(100%/24))]',
          isDropTarget && 'bg-accent/30',
        )}
        data-calendar-date={dateKey}
        data-today={isToday ? '' : undefined}
        ref={ref}
        {...selectSlot}
      >
        {loading ? (
          <div className="absolute inset-x-1 top-[30%] h-[6%]">
            <CalendarItemSkeleton display="block" {...(loadingLabel ? { label: loadingLabel } : {})} />
          </div>
        ) : (
          segments.map((segment) => {
            const position = timeGridPosition(segment)
            const lane = lanes.get(segment.recordKey) ?? {
              laneCount: 1,
              laneIndex: 0,
            }
            const width = 100 / lane.laneCount

            return (
              <div
                className="@container-size/calendar-item absolute px-px"
                key={segment.recordKey}
                style={{
                  height: `${position.heightPct}%`,
                  left: `${lane.laneIndex * width}%`,
                  top: `${position.topPct}%`,
                  width: `${width}%`,
                }}
              >
                {renderSegment(segment)}
              </div>
            )
          })
        )}

        {isToday && nowMinutes !== null ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 z-10 border-destructive border-t-2"
            data-slot="calendar-now-line"
            style={{ top: `${(nowMinutes / 1440) * 100}%` }}
          >
            <span className="-start-1 -top-[5px] absolute size-2 rounded-full bg-destructive" />
          </div>
        ) : null}
      </div>
    </section>
  )
}
