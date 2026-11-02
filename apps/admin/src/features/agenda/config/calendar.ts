/**
 * The agenda reads and writes in one fixed zone, so the server render and the browser agree on every date and on the
 * window a month covers. Brazil has no daylight saving time, so the offset is fixed too.
 */
export const AGENDA_TIME_ZONE = 'America/Sao_Paulo'
const AGENDA_OFFSET = '-03:00'

/** A window of the agenda, as the instants the api's `listAgendaQuery` takes (ISO 8601 with an offset). */
export type AgendaWindow = { from: string; to: string }

/** What the agenda list asks for: a window and, optionally, the tag its entries must carry. */
export type AgendaListQuery = AgendaWindow & { tag?: number }

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/

export const isMonth = (value: string): boolean => MONTH.test(value)

function zoned(date: Date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: AGENDA_TIME_ZONE,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(date)
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((entry) => entry.type === type)?.value ?? ''
  return { year: part('year'), month: part('month'), day: part('day'), hour: part('hour'), minute: part('minute') }
}

/** The `YYYY-MM` month `date` falls in. */
export function monthOf(date: Date): string {
  const { year, month } = zoned(date)
  return `${year}-${month}`
}

/** The month `delta` months from `month`. */
export function shiftMonth(month: string, delta: number): string {
  const [year = 0, number = 1] = month.split('-').map(Number)
  const index = year * 12 + (number - 1) + delta
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`
}

const monthStart = (month: string) => new Date(`${month}-01T00:00:00${AGENDA_OFFSET}`)

/** The window of `month` (the current month when none is given): every instant from its first to its last millisecond. */
export function agendaWindow(month: string | undefined, now: Date): AgendaWindow {
  const target = month ?? monthOf(now)
  return {
    from: monthStart(target).toISOString(),
    to: new Date(monthStart(shiftMonth(target, 1)).getTime() - 1).toISOString(),
  }
}

/** "novembro de 2026". */
export const formatMonth = (month: string): string =>
  new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${month}-15T12:00:00Z`),
  )

export const formatDate = (date: Date): string =>
  new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeZone: AGENDA_TIME_ZONE }).format(date)

export const formatDateTime = (date: Date): string =>
  new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeStyle: 'short', timeZone: AGENDA_TIME_ZONE }).format(date)

/** The value of a `datetime-local` input for `date`: `YYYY-MM-DDTHH:mm` in the agenda's zone. */
export function toLocalInput(date: Date): string {
  const { year, month, day, hour, minute } = zoned(date)
  return `${year}-${month}-${day}T${hour}:${minute}`
}

/** The instant (ISO 8601 with the agenda's offset) a `datetime-local` value stands for. */
export const fromLocalInput = (local: string): string => `${local}${local.length === 16 ? ':00' : ''}${AGENDA_OFFSET}`
