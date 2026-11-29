const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export function formatCents(cents: number): string
export function formatCents(cents: number | null): string | null
export function formatCents(cents: number | null) {
  if (cents === null) return null
  // Cut toward zero, never round; adding 0 turns -0 into 0 so a cut negative never reads -R$ 0,00.
  return brl.format((Math.trunc(cents) + 0) / 100)
}

const AMOUNT = /^(-?)(\d*)(?:\.(\d*))?$/

export const toCents = (value: string) => {
  const cleaned = value.replace(/[^\d,.-]/g, '')
  const isDotDecimal = !cleaned.includes(',') && /^-?\d*\.\d{1,2}$/.test(cleaned)
  const normalized = isDotDecimal ? cleaned : cleaned.replace(/\./g, '').replace(',', '.')
  const [, sign, whole = '', fraction = ''] = AMOUNT.exec(normalized) ?? []
  if (sign === undefined || (whole === '' && fraction === '') || fraction.length > 2) return null
  const cents = Number(whole || '0') * 100 + Number(fraction.padEnd(2, '0'))
  if (!Number.isSafeInteger(cents)) return null
  return sign === '-' && cents !== 0 ? -cents : cents
}
