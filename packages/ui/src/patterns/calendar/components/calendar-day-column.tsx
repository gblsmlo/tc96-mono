'use client'

import { CollisionPriority } from '@dnd-kit/abstract'
import { pointerIntersection } from '@dnd-kit/collision'
import { useDroppable } from '@dnd-kit/react'
import { calendarDateKey } from '@tc96/ui/helpers/calendar-date'
import type { MouseEvent, PointerEvent, ReactNode } from 'react'
import { useId, useRef } from 'react'
import type { CalendarItemSegment, TimeGridLane } from '../lib/calendar-layout'
import { timeGridPosition } from '../lib/calendar-layout'
import { type CalendarSkeletonBlock, calendarSkeletonBlocks } from '../lib/calendar-skeleton'
import { createCalendarDropId } from '../lib/drag-and-drop'
import { slotFromOffset } from '../lib/slot'
import type { CalendarDate, CalendarSlot } from '../types'
import { CalendarDayColumnFrame, CalendarNowLine, CalendarSkeletonBlocks } from './calendar-time-grid-frame'

/** Props of `CalendarDayColumn`. */
export interface CalendarDayColumnProps<TRecord> {
  /** Day the column stands for. */
  date: CalendarDate
  /** Whether timed items can be dropped on the column. */
  dropEnabled: boolean
  /** Screen-reader heading of the column. */
  headingLabel: string
  /** Marks the column as today and shows the "now" line in it. */
  isToday: boolean
  /** Lane of each overlapping segment by record key, to split the column width. */
  lanes: ReadonlyMap<string, TimeGridLane>
  /** Shows skeleton cards; the segments stay on screen. */
  loading: boolean
  /** Accessible name of the skeleton cards; only the first card of the column is announced. */
  loadingLabel?: string
  /** Minutos do instante corrente no fuso — posiciona a linha "agora". */
  nowMinutes: number | null
  /** Called when the bare column is clicked; without it the column has no click handler. */
  onSlotSelect?: (slot: CalendarSlot) => void
  /** Renders one segment, usually a `EventChip` with `display="block"`. */
  renderSegment: (segment: CalendarItemSegment<TRecord>) => ReactNode
  /** Timed segments of the day. */
  segments: readonly CalendarItemSegment<TRecord>[]
  /** Windows of the skeleton cards drawn while `loading`. Defaults to the seeded arrangement of this day alone, which is never empty. */
  skeletonBlocks?: readonly CalendarSkeletonBlock[]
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
  skeletonBlocks,
  snapMinutes = 15,
}: CalendarDayColumnProps<TRecord>) {
  const instanceId = useId()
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
    <CalendarDayColumnFrame
      date={date}
      headingLabel={headingLabel}
      isDropTarget={isDropTarget}
      isToday={isToday}
      surfaceProps={selectSlot}
      surfaceRef={ref}
    >
      {loading ? (
        <CalendarSkeletonBlocks
          blocks={skeletonBlocks ?? calendarSkeletonBlocks([date]).get(dateKey) ?? []}
          {...(loadingLabel ? { label: loadingLabel } : {})}
        />
      ) : null}
      {segments.map((segment) => {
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
      })}

      {isToday && nowMinutes !== null ? <CalendarNowLine minutes={nowMinutes} /> : null}
    </CalendarDayColumnFrame>
  )
}
