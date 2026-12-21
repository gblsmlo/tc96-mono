'use client'

import { calendarDateKey, isSameCalendarDate } from '@tc96/ui/helpers/calendar-date'
import { ScrollArea } from '@tc96/ui/scroll-area'
import { cn } from '@tc96/ui/lib/cn'
import type { HTMLAttributes, ReactNode, Ref } from 'react'
import { useId, useLayoutEffect, useRef } from 'react'
import { timeGridPosition } from '../lib/calendar-layout'
import type { CalendarSkeletonBlock } from '../lib/calendar-skeleton'
import type { CalendarDate } from '../types'
import { CalendarItemSkeleton } from './calendar-item-skeleton'

/** Altura fixa por hora: layout determinístico, sem medir o container. */
const HOUR_HEIGHT_REM = 3
const INITIAL_SCROLL_HOUR = 7

/**
 * The header, all-day row, hour gutter and scroll box of the time grid,
 * without drag and drop, so the collection's loading fallback draws the same
 * geometry and opening scroll before the calendar's code loads.
 */
export function CalendarTimeGridFrame({
  dayNumberLabels,
  gridLabel,
  hourLabels,
  range,
  renderAllDayCell,
  renderDayColumn,
  timeZoneLabel,
  today,
}: Readonly<{
  dayNumberLabels: readonly { label: string; weekday: string }[]
  gridLabel: string
  hourLabels: readonly string[]
  range: readonly CalendarDate[]
  renderAllDayCell: (date: CalendarDate) => ReactNode
  renderDayColumn: (date: CalendarDate) => ReactNode
  timeZoneLabel: string
  today: CalendarDate
}>) {
  const viewportRef = useRef<HTMLDivElement | null>(null)
  const columnsTemplate = `4rem repeat(${range.length}, minmax(0, 1fr))`

  // O dia útil começa bem depois da meia-noite; abrir a grade já em ~07h evita
  // um scroll manual a cada visita.
  useLayoutEffect(() => {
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
        {range.map(renderAllDayCell)}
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

          {range.map(renderDayColumn)}
        </div>
      </ScrollArea>
    </div>
  )
}

export function CalendarAllDayCellFrame({
  cellRef,
  children,
  date,
  isDropTarget = false,
}: Readonly<{
  cellRef?: Ref<HTMLDivElement>
  children?: ReactNode
  date: CalendarDate
  isDropTarget?: boolean
}>) {
  return (
    <div
      className={cn(
        'flex min-h-7 min-w-0 flex-col gap-0.5 border-border/80 border-s p-0.5',
        isDropTarget && 'bg-accent/40',
      )}
      data-calendar-all-day-date={calendarDateKey(date)}
      ref={cellRef}
    >
      {children}
    </div>
  )
}

export function CalendarDayColumnFrame({
  children,
  date,
  headingLabel,
  isDropTarget = false,
  isToday,
  surfaceProps,
  surfaceRef,
}: Readonly<{
  children?: ReactNode
  date: CalendarDate
  headingLabel: string
  isDropTarget?: boolean
  isToday: boolean
  surfaceProps?: Pick<HTMLAttributes<HTMLDivElement>, 'onClick' | 'onPointerDown'>
  surfaceRef?: Ref<HTMLDivElement>
}>) {
  const titleId = `calendar-day-column-title-${useId()}`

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
        data-calendar-date={calendarDateKey(date)}
        data-today={isToday ? '' : undefined}
        ref={surfaceRef}
        {...surfaceProps}
      >
        {children}
      </div>
    </section>
  )
}

export function CalendarSkeletonBlocks({
  blocks,
  label,
}: Readonly<{ blocks: readonly CalendarSkeletonBlock[]; label?: string }>) {
  return blocks.map((block, index) => {
    const position = timeGridPosition(block)

    return (
      <div
        aria-hidden={index > 0 ? 'true' : undefined}
        className="absolute inset-x-0 px-px"
        key={`${block.startMinutes}-${block.endMinutes}`}
        style={{
          height: `${position.heightPct}%`,
          top: `${position.topPct}%`,
        }}
      >
        <CalendarItemSkeleton display="block" {...(label ? { label } : {})} />
      </div>
    )
  })
}

export function CalendarNowLine({ minutes }: Readonly<{ minutes: number }>) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 z-10 border-destructive border-t-2"
      data-slot="calendar-now-line"
      style={{ top: `${(minutes / 1440) * 100}%` }}
    >
      <span className="-start-1 -top-[5px] absolute size-2 rounded-full bg-destructive" />
    </div>
  )
}
