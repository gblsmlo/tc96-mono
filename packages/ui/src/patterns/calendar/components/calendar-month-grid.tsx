'use client'

import { calendarDateKey, isSameCalendarDate } from '@tc96/ui/helpers/calendar-date'
import type { ReactNode } from 'react'
import type { CalendarItemSegment } from '../lib/calendar-layout'
import type { CalendarDate } from '../types'
import { CalendarMonthDayCell } from './calendar-month-day-cell'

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
  /** Shows skeletons in the first `loadingCount` cells instead of segments. */
  loading: boolean
  /** Number of cells that show a skeleton while `loading`. */
  loadingCount: number
  /** Accessible name of the skeletons. */
  loadingLabel?: string
  /** Chips shown per cell before the rest collapses into a "+N" popover. */
  maxVisibleRecords: number
  /** Makes the day title in the "+N" popover a button that calls this with the day. */
  onDaySelect?: (date: CalendarDate) => void
  /** Days to render, whole weeks of seven. */
  range: readonly CalendarDate[]
  /** Renders one segment, usually a `CalendarEventChip`. */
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
  const weeks: CalendarDate[][] = []
  for (let index = 0; index < range.length; index += 7) {
    weeks.push(range.slice(index, index + 7) as CalendarDate[])
  }

  return (
    <div
      className="grid min-w-0 overflow-hidden rounded-lg border border-border/80 bg-border/70"
      data-slot="calendar-month-grid"
    >
      <h2 className="sr-only">{gridLabel}</h2>
      <div aria-hidden="true" className="grid grid-cols-7 gap-px">
        {weekdayLabels.map((label) => (
          <div className="bg-background px-1.5 py-2 text-center font-medium text-muted-foreground text-xs" key={label}>
            {label}
          </div>
        ))}
      </div>

      {weeks.map((week, weekIndex) => (
        <div className="grid grid-cols-7 gap-px pt-px" key={calendarDateKey(week[0] as CalendarDate)}>
          {week.map((date, dayIndex) => {
            const position = weekIndex * 7 + dayIndex

            return (
              <CalendarMonthDayCell
                date={date}
                dayLabel={dayLabelOf(date)}
                dropEnabled={dropEnabled}
                isOutsideMonth={date.month !== anchorMonth}
                isToday={isSameCalendarDate(date, today)}
                key={calendarDateKey(date)}
                loading={loading}
                maxVisibleRecords={maxVisibleRecords}
                overflowLabel={(hiddenCount) => `+${hiddenCount}`}
                renderSegment={renderSegment}
                segments={segmentsByDay.get(calendarDateKey(date)) ?? []}
                showSkeleton={loading && position < loadingCount}
                {...(loadingLabel ? { loadingLabel } : {})}
                {...(onDaySelect ? { onDaySelect } : {})}
              />
            )
          })}
        </div>
      ))}
    </div>
  )
}
