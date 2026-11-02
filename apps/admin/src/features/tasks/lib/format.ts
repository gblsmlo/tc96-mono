const pad = (value: number) => String(value).padStart(2, '0')

/** `02/11/2026` for an all-day instant, `02/11/2026 09:30` otherwise, in the browser's time zone. */
export function formatInstant(value: Date | string, allDay = false): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const day = `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`
  return allDay ? day : `${day} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}
