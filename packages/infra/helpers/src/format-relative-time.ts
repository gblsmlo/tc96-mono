const formatters = new Map<string, Intl.RelativeTimeFormat>()

const formatterOf = (locale: string) => {
  let formatter = formatters.get(locale)
  if (!formatter) {
    formatter = new Intl.RelativeTimeFormat(locale, { numeric: 'always' })
    formatters.set(locale, formatter)
  }
  return formatter
}

const UNITS = [
  ['year', 365 * 24 * 60 * 60],
  ['month', 30 * 24 * 60 * 60],
  ['week', 7 * 24 * 60 * 60],
  ['day', 24 * 60 * 60],
  ['hour', 60 * 60],
  ['minute', 60],
] as const

/** "há 1 mês", "há 5 minutos" in `locale`; under a minute, `justNowLabel`. */
export function formatRelativeTime(at: Date, now: Date, locale: string, justNowLabel: string) {
  const seconds = Math.round((at.getTime() - now.getTime()) / 1000)
  for (const [unit, size] of UNITS) {
    if (Math.abs(seconds) >= size) return formatterOf(locale).format(Math.trunc(seconds / size), unit)
  }
  return justNowLabel
}
