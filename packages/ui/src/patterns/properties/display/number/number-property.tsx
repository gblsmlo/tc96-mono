'use client'

import { formatAmount } from '@tc96/ui/helpers/format'
import { useState } from 'react'
import type { TextPropertyLabels } from '../../shared/property-labels'
import type { PropertyVariant } from '../../shared/property-surface'
import { TextProperty } from '../text/text-property'
import { moneyPlaceholder, parseNumberPropertyValue } from './number-value'

export interface NumberPropertyProps {
  value: number | null
  ariaLabel?: string
  currency?: string
  labels?: Partial<TextPropertyLabels>
  locale?: string
  variant?: PropertyVariant
  onValueChange?: (value: number | null) => void
}

/** An inline number field: a whole number, or an amount in minor units (cents) when `currency` is set, which shows zero in that currency (`R$ 0,00`) while empty unless `labels.fallback` says otherwise. Text that is not a number is kept as typed and reported as `NaN`, so the form can show its issue. */
export function NumberProperty({
  ariaLabel,
  currency,
  labels,
  locale,
  onValueChange,
  value,
  variant,
}: Readonly<NumberPropertyProps>) {
  const [typed, setTyped] = useState<string | null>(null)
  const fractionDigits = currency ? 2 : 0
  const format = (current: number) =>
    currency
      ? formatAmount(current / 100, { currency, locale })
      : formatAmount(current, {
          locale,
          maximumFractionDigits: 0,
          style: 'decimal',
        })
  const shown = value === null ? null : Number.isNaN(value) ? typed : format(value)

  return (
    <TextProperty
      ariaLabel={ariaLabel}
      editing="inline"
      labels={currency ? { fallback: moneyPlaceholder(currency, locale), ...labels } : labels}
      onCommit={
        onValueChange
          ? (next) => {
              const parsed = parseNumberPropertyValue(next, {
                fractionDigits,
                locale,
              })
              setTyped(Number.isNaN(parsed) ? next : null)
              onValueChange(parsed)
            }
          : undefined
      }
      value={shown}
      variant={variant}
    />
  )
}
