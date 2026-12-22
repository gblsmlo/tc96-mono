import type { CalendarDate, CalendarRangeMode } from '@tc96/ui/helpers/calendar-date'

export type { CalendarDate } from '@tc96/ui/helpers/calendar-date'

/** Period the calendar shows: `day`, `week` or `month`. */
export type CalendarViewMode = CalendarRangeMode

/** When a record happens, returned by `getRecordSchedule`. */
export interface CalendarRecordSchedule {
  /** `null` é o instante único (item só com prazo); o time grid dá altura mínima. */
  end: Date | null
  /** Places the record in the all-day strip (or as a month chip) instead of the time grid. */
  isAllDay: boolean
  /** First instant of the record. */
  start: Date
}

/** Where a segment renders: the all-day strip, a month cell or the time grid. */
export type CalendarItemPlacement = 'all-day' | 'month' | 'time-grid'

/** Context `renderRecord` receives for one segment of a record. */
export interface CalendarRecordRenderContext {
  /** Dia do segmento — item multi-dia é fatiado em um segmento por dia. */
  date: CalendarDate
  /** Minutos do fim do segmento dentro do dia; `null` fora do time grid. */
  endMinutes: number | null
  /** O segmento contém o fim real do item. */
  isEnd: boolean
  /** O segmento contém o início real do item. */
  isStart: boolean
  /** Where this segment renders; use it to pick the chip `display`. */
  placement: CalendarItemPlacement
  /** Minutos do início do segmento dentro do dia; `null` fora do time grid. */
  startMinutes: number | null
}

/** New window of a record after a drop or resize, passed to `onRecordReschedule`. */
export interface CalendarRecordReschedule<TRecord = unknown> {
  /** New end, or `null` for a single instant. */
  end: Date | null
  /** Whether the record lands in the all-day strip. */
  isAllDay: boolean
  /** Record being rescheduled. */
  record: TRecord
  /** Key of the record from `collection.getKey`, as a string. */
  recordKey: string
  /** Janela original no momento em que a interação começou. */
  sourceEnd: Date | null
  /** Start of the window before the interaction. */
  sourceStart: Date
  /** New start. */
  start: Date
}

/** Empty time-grid slot a click selects, for `onSlotSelect`. */
export interface CalendarSlot {
  /** Day of the clicked column. */
  day: CalendarDate
  /** End of the slot in minutes from midnight; one `snapMinutes` after the start. */
  endMinutes: number
  /** Start of the slot in minutes from midnight, floored to `snapMinutes`. */
  startMinutes: number
}
