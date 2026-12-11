'use client'

import { calendarDateKey, isSameCalendarDate } from '@tc96/ui/helpers/calendar-date'
import { ScrollArea } from '@tc96/ui/scroll-area'
import { cn } from '@tc96/ui/lib/cn'
import type { ReactNode } from 'react'
import { useEffect, useRef } from 'react'
import type { CalendarItemSegment, TimeGridLane } from '../lib/calendar-layout'
import type { CalendarDay, CalendarSlot } from '../types'
import { CalendarAllDayCell } from './calendar-all-day-cell'
import { CalendarDayColumn } from './calendar-day-column'

/** Altura fixa por hora: layout determinístico, sem medir o container. */
const HOUR_HEIGHT_REM = 3
const INITIAL_SCROLL_HOUR = 7

/** Props of `CalendarTimeGrid`. */
export interface CalendarTimeGridProps<TRecord> {
  /** All-day segments grouped by day key (`calendarDateKey`). */
  allDaySegmentsByDay: ReadonlyMap<string, CalendarItemSegment<TRecord>[]>
  /** Screen-reader heading of a day column. */
  columnHeadingOf: (date: CalendarDay) => string
  /** Visible weekday and day number of each day in `range`, by index. */
  dayNumberLabels: readonly { label: string; weekday: string }[]
  /** Whether items can be dropped on the strip and columns. */
  dropEnabled: boolean
  /** Screen-reader heading of the grid. */
  gridLabel: string
  /** Label of each of the 24 hours, from midnight. */
  hourLabels: readonly string[]
  /** Lane layout of overlapping timed segments, by day key then record key. */
  lanesByDay: ReadonlyMap<string, ReadonlyMap<string, TimeGridLane>>
  /** Shows a skeleton in each day column instead of segments. */
  loading: boolean
  /** Accessible name of the skeletons. */
  loadingLabel?: string
  /** Minutes since midnight of the current instant, for the "now" line; `null` hides it. */
  nowMinutes: number | null
  /** Called when a bare column is clicked; without it slots are not selectable. */
  onSlotSelect?: (slot: CalendarSlot) => void
  /** Days to render, one column each. */
  range: readonly CalendarDay[]
  /** Renders an all-day segment. */
  renderAllDaySegment: (segment: CalendarItemSegment<TRecord>) => ReactNode
  /** Renders a timed segment. */
  renderSegment: (segment: CalendarItemSegment<TRecord>) => ReactNode
  /** Minutes a selected slot snaps to. */
  snapMinutes: number
  /** Timed segments grouped by day key (`calendarDateKey`). */
  timedSegmentsByDay: ReadonlyMap<string, CalendarItemSegment<TRecord>[]>
  /** Label of the time zone in the header corner. */
  timeZoneLabel: string
  /** Day highlighted as today. */
  today: CalendarDay
}

/** Day or week time grid: day headers, an all-day strip and 24 hour rows. Opens scrolled to about 07:00. */
export function CalendarTimeGrid<TRecord>({
  allDaySegmentsByDay,
  columnHeadingOf,
  dayNumberLabels,
  dropEnabled,
  gridLabel,
  hourLabels,
  lanesByDay,
  loading,
  loadingLabel,
  nowMinutes,
  onSlotSelect,
  range,
  renderAllDaySegment,
  renderSegment,
  snapMinutes,
  timedSegmentsByDay,
  timeZoneLabel,
  today,
}: CalendarTimeGridProps<TRecord>) {
  const viewportRef = useRef<HTMLDivElement | null>(null)
  const columnsTemplate = `4rem repeat(${range.length}, minmax(0, 1fr))`

  // O dia útil começa bem depois da meia-noite; abrir a grade já em ~07h evita
  // um scroll manual a cada visita.
  useEffect(() => {
    const viewport = viewportRef.current?.querySelector('[data-slot=scroll-area-viewport]')
    if (!(viewport instanceof HTMLElement)) return

    const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
    viewport.scrollTop = INITIAL_SCROLL_HOUR * HOUR_HEIGHT_REM * rem
  }, [])

  return (
    <div
      className="group/time-grid flex h-full min-h-0 min-w-0 flex-col overflow-hidden rounded-lg border border-border/80"
      data-slot="calendar-time-grid"
    >
      <h2 className="sr-only">{gridLabel}</h2>

      <div
        className="grid border-border/80 border-b group-has-[[data-has-overflow-y]]/time-grid:pe-2.5"
        style={{ gridTemplateColumns: columnsTemplate }}
      >
        <div className="px-2 py-2 text-end text-[0.625rem] text-muted-foreground">{timeZoneLabel}</div>
        {range.map((date, index) => {
          const labels = dayNumberLabels[index]

          return (
            <div
              aria-hidden="true"
              className="flex items-baseline justify-center gap-1 border-border/80 border-s px-1.5 py-2"
              data-today={isSameCalendarDate(date, today) ? '' : undefined}
              key={calendarDateKey(date)}
            >
              <span className="text-muted-foreground text-xs">{labels?.weekday}</span>
              <span
                className={cn(
                  'flex size-6 items-center justify-center rounded-full font-medium text-sm tabular-nums',
                  isSameCalendarDate(date, today) && 'bg-primary text-primary-foreground',
                )}
              >
                {labels?.label}
              </span>
            </div>
          )
        })}
      </div>

      <div
        className="grid border-border/80 border-b group-has-[[data-has-overflow-y]]/time-grid:pe-2.5"
        style={{ gridTemplateColumns: columnsTemplate }}
      >
        <div className="px-2 py-1 text-end text-[0.625rem] text-muted-foreground">
          <span className="sr-only">Dia inteiro</span>
          <span aria-hidden="true">dia inteiro</span>
        </div>
        {range.map((date) => (
          <CalendarAllDayCell
            date={date}
            dropEnabled={dropEnabled}
            key={calendarDateKey(date)}
            renderSegment={renderAllDaySegment}
            segments={allDaySegmentsByDay.get(calendarDateKey(date)) ?? []}
          />
        ))}
      </div>

      <ScrollArea className="min-h-0 flex-1" fill ref={viewportRef} scrollFade scrollbarGutter>
        <div
          className="grid"
          style={{
            gridTemplateColumns: columnsTemplate,
            height: `${24 * HOUR_HEIGHT_REM}rem`,
          }}
        >
          <div aria-hidden="true" className="relative">
            {hourLabels.map((label, hour) => (
              <span
                className="absolute end-2 -translate-y-1/2 text-[0.625rem] text-muted-foreground tabular-nums"
                key={label}
                style={{ top: `${(hour / 24) * 100}%` }}
              >
                {hour === 0 ? '' : label}
              </span>
            ))}
          </div>

          {range.map((date) => (
            <CalendarDayColumn
              date={date}
              dropEnabled={dropEnabled}
              headingLabel={columnHeadingOf(date)}
              isToday={isSameCalendarDate(date, today)}
              key={calendarDateKey(date)}
              lanes={lanesByDay.get(calendarDateKey(date)) ?? new Map()}
              loading={loading}
              nowMinutes={nowMinutes}
              renderSegment={renderSegment}
              segments={timedSegmentsByDay.get(calendarDateKey(date)) ?? []}
              snapMinutes={snapMinutes}
              {...(loadingLabel ? { loadingLabel } : {})}
              {...(onSlotSelect ? { onSlotSelect } : {})}
            />
          ))}
        </div>
      </ScrollArea>
    </div>
  )
}
