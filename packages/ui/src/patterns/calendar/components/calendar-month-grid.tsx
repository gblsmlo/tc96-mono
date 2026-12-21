'use client'

import { calendarDateKey, isSameCalendarDate } from '@tc96/ui/helpers/calendar-date'
import type { ReactNode } from 'react'
import { useMemo } from 'react'
import { type CalendarItemSegment, hasCalendarSegments } from '../lib/calendar-layout'
import { calendarSkeletonDays } from '../lib/calendar-skeleton'
import type { CalendarDate } from '../types'
import { CalendarMonthDayCell } from './calendar-month-day-cell'
import { CalendarMonthGridFrame } from './calendar-month-grid-frame'

/** Props of `CalendarMonthGrid`. */
export interface CalendarMonthGridProps<TRecord> {
  /** Month number of the anchor; days of other months render dimmed. */
  anchorMonth: number
  /** Accessible label of a day cell. */
  dayLabelOf: (date: CalendarDate) => string
  /** Whether items can be dropped on the day cells. */
  dropEnabled: boolean
  /** Screen-reader heading of the grid. */
  gridLabel: string
  /** Shows a skeleton chip in `loadingCount` cells only when no day has a segment; the segments it already has stay on screen. */
  loading: boolean
  /** Number of cells that show a skeleton while `loading`; the cells are picked from each day's key, so they vary by month and never move between renders. */
  loadingCount: number
  /** Accessible name of the skeletons. */
  loadingLabel?: string
  /** Chips shown per cell before the rest collapses into a "+N" popover. */
  maxVisibleRecords: number
  /** Makes the day title in the "+N" popover a button that calls this with the day. */
  onDaySelect?: (date: CalendarDate) => void
  /** Days to render, whole weeks of seven. */
  range: readonly CalendarDate[]
  /** Renders one segment, usually a `EventChip`. */
  renderSegment: (segment: CalendarItemSegment<TRecord>) => ReactNode
  /** Segments grouped by day key (`calendarDateKey`). */
  segmentsByDay: ReadonlyMap<string, CalendarItemSegment<TRecord>[]>
  /** Day highlighted as today. */
  today: CalendarDate
  /** Column headers, one per weekday, in display order. */
  weekdayLabels: readonly string[]
}

/** Month grid of weekly rows with day cells, overflow popovers and drop targets. */
export function CalendarMonthGrid<TRecord>({
  anchorMonth,
  dayLabelOf,
  dropEnabled,
  gridLabel,
  loading,
  loadingCount,
  loadingLabel,
  maxVisibleRecords,
  onDaySelect,
  range,
  renderSegment,
  segmentsByDay,
  today,
  weekdayLabels,
}: CalendarMonthGridProps<TRecord>) {
  const showSkeletons = loading && !hasCalendarSegments(segmentsByDay)
  const skeletonDays = useMemo(
    () => (showSkeletons ? calendarSkeletonDays(range, loadingCount, anchorMonth) : null),
    [anchorMonth, loadingCount, range, showSkeletons],
  )

  return (
    <CalendarMonthGridFrame
      gridLabel={gridLabel}
      range={range}
      renderDay={(date) => (
        <CalendarMonthDayCell
          date={date}
          dayLabel={dayLabelOf(date)}
          dropEnabled={dropEnabled}
          isOutsideMonth={date.month !== anchorMonth}
          isToday={isSameCalendarDate(date, today)}
          key={calendarDateKey(date)}
          maxVisibleRecords={maxVisibleRecords}
          overflowLabel={(hiddenCount) => `+${hiddenCount}`}
          renderSegment={renderSegment}
          segments={segmentsByDay.get(calendarDateKey(date)) ?? []}
          showSkeleton={skeletonDays?.has(calendarDateKey(date)) ?? false}
          {...(loadingLabel ? { loadingLabel } : {})}
          {...(onDaySelect ? { onDaySelect } : {})}
        />
      )}
      weekdayLabels={weekdayLabels}
    />
  )
}
