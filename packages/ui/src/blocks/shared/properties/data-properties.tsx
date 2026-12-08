'use client'

import { formatDate, resolveTimeZone } from '@tc96/ui/helpers/date'
import type { PropertyOption } from '@tc96/ui/patterns/properties/core'
import { DateProperty } from '@tc96/ui/patterns/properties/display/date/date-property'
import { PersonProperty } from '@tc96/ui/patterns/properties/display/person/person-property'
import { SelectProperty } from '@tc96/ui/patterns/properties/display/select/select-property'
import type { DataOptionAppearance, DataPerson, DataPropertyVariant as PropertyVariant } from './types'

const defaultDataLocale = 'pt-BR'
const defaultDataTimeZone = resolveTimeZone()

export function dataSelectOptions<TValue extends string>(
  values: readonly TValue[],
  labels: Record<TValue, string>,
  appearance: Record<TValue, DataOptionAppearance>,
): PropertyOption[] {
  return values.map((value) => ({
    icon: appearance[value].icon,
    label: labels[value],
    tone: appearance[value].tone,
    value,
    weight: appearance[value].weight,
  }))
}

export interface DataSelectProps<TValue extends string> {
  /** Accessible name of the control. */
  ariaLabel: string
  /** Called with the new value when the user changes it. */
  onChange?: (value: TValue) => void
  /** Options of the control as `{ id, label }` items. */
  options: readonly PropertyOption[]
  /** The current value. */
  value: TValue
  /** Which collection the block shows. */
  variant?: PropertyVariant
}

/** Renders the select part of `Data`. Takes prepared data through props; it never fetches or persists. */
export function DataSelect<TValue extends string>({
  ariaLabel,
  onChange,
  options,
  value,
  variant,
}: Readonly<DataSelectProps<TValue>>) {
  return (
    <SelectProperty
      ariaLabel={ariaLabel}
      onValueChange={
        onChange
          ? (next) => {
              const option = options.find((item) => item.value === next)
              if (option) onChange(option.value as TValue)
            }
          : undefined
      }
      options={options}
      value={value}
      variant={variant}
    />
  )
}

export interface DataOwnerProps {
  /** Accessible name of the control. */
  ariaLabel: string
  /** Shows only the avatar, without the name. */
  avatarOnly?: boolean
  /** Called with the new value when the user changes it. */
  onChange?: (ownerId: string) => void
  /** Owner catalog for the Responsável filter and the owner cells. */
  owners: readonly DataPerson[]
  /** Text shown while the field is empty. */
  placeholder: string
  /** The current value. */
  value: string | null
  /** Which collection the block shows. */
  variant?: PropertyVariant
}

/** Renders the owner part of `Data`. Takes prepared data through props; it never fetches or persists. */
export function DataOwner({
  ariaLabel,
  avatarOnly = false,
  onChange,
  owners,
  placeholder,
  value,
  variant,
}: Readonly<DataOwnerProps>) {
  return (
    <PersonProperty
      ariaLabel={ariaLabel}
      display={avatarOnly ? 'avatar' : 'full'}
      onValueChange={onChange}
      options={owners.map((owner) => ({
        imageUrl: owner.imageUrl,
        label: owner.label,
        value: owner.id,
      }))}
      placeholder={placeholder}
      value={value}
      variant={variant}
    />
  )
}

export interface DataDateProps {
  /** Accessible name of the control. */
  ariaLabel: string
  /** Text shown instead of the formatted date. */
  displayLabel?: string
  /** Content shown when there is no value. */
  fallback: string
  /** BCP 47 locale used to format dates and numbers. */
  locale?: string
  /** Marks the value as overdue. */
  overdue?: boolean
  /** IANA time zone dates are shown in; defaults to the viewer zone. */
  timeZone?: string
  /** The current value. */
  value: string | null
  /** Which collection the block shows. */
  variant?: PropertyVariant
  /** Shows the time after the date. */
  withTime?: boolean
}

function formatDateWithTime(value: string | null, locale: string, timeZone: string): string | undefined {
  if (!value) return undefined
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return undefined
  return formatDate(date, 'dayTime', { locale, timeZone })
}

/** Renders the date part of `Data`. Takes prepared data through props; it never fetches or persists. */
export function DataDate({
  ariaLabel,
  displayLabel,
  fallback,
  locale = defaultDataLocale,
  overdue = false,
  timeZone = defaultDataTimeZone,
  value,
  variant,
  withTime = false,
}: Readonly<DataDateProps>) {
  return (
    <DateProperty
      ariaLabel={ariaLabel}
      displayLabel={displayLabel ?? (withTime ? formatDateWithTime(value, locale, timeZone) : undefined)}
      isOverdue={overdue}
      labels={{ fallback }}
      locale={locale}
      timeZone={timeZone}
      value={value}
      variant={variant}
    />
  )
}
