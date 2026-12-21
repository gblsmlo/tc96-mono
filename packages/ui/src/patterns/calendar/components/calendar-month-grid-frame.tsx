import { calendarDateKey } from '@tc96/ui/helpers/calendar-date'
import { ScrollArea } from '@tc96/ui/scroll-area'
import { cn } from '@tc96/ui/lib/cn'
import type { ReactNode, Ref } from 'react'
import type { CalendarDate } from '../types'

/**
 * The weekday header and weekly rows of the month grid, without drag and drop
 * or the overflow popover, so the collection's loading fallback draws the
 * same geometry before the calendar's code loads.
 */
export function CalendarMonthGridFrame({
  gridLabel,
  range,
  renderDay,
  weekdayLabels,
}: Readonly<{
  gridLabel: string
  range: readonly CalendarDate[]
  renderDay: (date: CalendarDate) => ReactNode
  weekdayLabels: readonly string[]
}>) {
  const weeks: CalendarDate[][] = []
  for (let index = 0; index < range.length; index += 7) {
    weeks.push(range.slice(index, index + 7) as CalendarDate[])
  }

  return (
    <div
      className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden rounded-lg border border-border/80 bg-border/70"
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

      <ScrollArea className="min-h-0 flex-1" fill>
        <div className="grid min-h-full" style={{ gridTemplateRows: `repeat(${weeks.length}, 1fr)` }}>
          {weeks.map((week) => (
            <div className="grid grid-cols-7 gap-px pt-px" key={calendarDateKey(week[0] as CalendarDate)}>
              {week.map(renderDay)}
            </div>
          ))}
        </div>
      </ScrollArea>
    </div>
  )
}

export function CalendarMonthDayCellFrame({
  cellRef,
  children,
  date,
  isDropTarget = false,
  isOutsideMonth,
  isToday,
}: Readonly<{
  cellRef?: Ref<HTMLDivElement>
  children?: ReactNode
  date: CalendarDate
  isDropTarget?: boolean
  isOutsideMonth: boolean
  isToday: boolean
}>) {
  return (
    <div
      className={cn(
        'flex min-h-24 min-w-0 flex-col gap-1 p-1.5',
        isOutsideMonth && 'text-muted-foreground',
        isDropTarget ? 'bg-accent/40 ring-1 ring-ring ring-inset' : isOutsideMonth ? 'bg-muted/30' : 'bg-background',
      )}
      data-calendar-date={calendarDateKey(date)}
      data-outside-month={isOutsideMonth ? '' : undefined}
      data-today={isToday ? '' : undefined}
      ref={cellRef}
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
      {children}
    </div>
  )
}
