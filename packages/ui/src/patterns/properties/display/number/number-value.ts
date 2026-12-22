import { formatAmount } from '@tc96/ui/helpers/format'

function separatorsOf(locale: string | undefined) {
  const parts = new Intl.NumberFormat(locale).formatToParts(1234567.5)
  return {
    decimal: parts.find((part) => part.type === 'decimal')?.value ?? '.',
    group: parts.find((part) => part.type === 'group')?.value ?? ',',
  }
}

function escapePattern(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function parseNumberPropertyValue(
  text: string | null,
  { fractionDigits = 0, locale }: { fractionDigits?: number; locale?: string },
): number | null {
  if ((text ?? '').trim() === '') return null
  const cleaned = (text ?? '').replace(/R\$|[A-Za-z$€£¥\s]/g, '')
  if (cleaned === '') return Number.NaN
  const { decimal, group } = separatorsOf(locale)
  const pattern = new RegExp(
    `^(\\d{1,3}(?:${escapePattern(group)}\\d{3})+|\\d+)(?:${escapePattern(decimal)}(\\d{1,${Math.max(fractionDigits, 1)}}))?$`,
  )
  const match = pattern.exec(cleaned)
  if (!match || (fractionDigits === 0 && match[2] !== undefined)) return Number.NaN
  const integer = (match[1] ?? '').split(group).join('')
  const fraction = (match[2] ?? '').padEnd(fractionDigits, '0')
  const value = Number(`${integer}${fraction}`)
  return Number.isSafeInteger(value) ? value : Number.NaN
}

export function moneyPlaceholder(currency: string, locale?: string): string {
  return formatAmount(0, { currency, locale })
}
