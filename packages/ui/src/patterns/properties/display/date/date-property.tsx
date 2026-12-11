'use client'

import type { DayPickerLocale } from '@daypicker/react'
import { Calendar } from '@tc96/ui/calendar'
import { defaultDateTimeZone, formatDate, parseDayOrInstant } from '@tc96/ui/helpers/date'
import { propertyIcons } from '@tc96/ui/lib/vocabulary'
import { cn } from '@tc96/ui/lib/cn'
import { useState } from 'react'
import { emitChange, isEditable } from '../../shared/lib/property-change'
import { PropertyCalendarPopover, type PropertyCalendarProps } from '../../shared/property-calendar-popover'
import type { PropertyChangeContext, PropertyPopoverDropdownPlacement } from '../../shared/property-catalog'
import {
  type DatePropertyLabels,
  defaultPropertyAriaLabels,
  defaultPropertyLabels,
  resolvePropertyLabels,
} from '../../shared/property-labels'
import { PropertySurface, type PropertyVariant } from '../../shared/property-surface'
import { PropertyTooltip } from '../../shared/property-tooltip'
import { formatDateProperty, parseDatePropertyValue, serializeDatePropertyValue } from './date-value'

/** Change context of `DateProperty`: the previous value and the picked `Date`. */
export interface DatePropertyActionContext extends PropertyChangeContext<string | null> {
  /** The picked day as a `Date`, or `null` when cleared. */
  date: Date | null
}

/** Props of `DateProperty`. */
export interface DatePropertyProps {
  /** ISO date string, or `null` when there is no date. */
  value: string | null
  /** Called with the next ISO value and a context that carries `previousValue` and the picked `date`; runs instead of `onValueChange` when both are set. */
  action?: (value: string | null, context: DatePropertyActionContext) => void
  /** Shows the clear button below the calendar. */
  allowClear?: boolean
  /** Accessible name. The trigger reads `<ariaLabel>: <value>` and a read-only value reads as an image with this name. */
  ariaLabel?: string
  /** DayPicker locale object for the calendar grid, which does not accept a tag. */
  calendarLocale?: DayPickerLocale
  /** Props passed to the calendar, spread after the display's own; `calendarProps.locale` wins. */
  calendarProps?: PropertyCalendarProps
  /** Classes added to the root element. */
  className?: string
  /** Disables the trigger so it does not open or change. */
  disabled?: boolean
  /** Text shown instead of the formatted date; it also names the trigger. */
  displayLabel?: string
  /** Moves the popup against its trigger; each field wins over the display's default. */
  dropdownPlacement?: PropertyPopoverDropdownPlacement
  /** Marks the date as overdue with `font-medium` and `data-overdue`; the consumer adds any wording through `displayLabel`. */
  isOverdue?: boolean
  /** Overrides the default texts, merged key by key over `defaultPropertyLabels`. */
  labels?: Partial<DatePropertyLabels>
  /** BCP 47 tag used to format text; defaults to `en-US`. */
  locale?: string
  /** Shows the value without letting it change. */
  readOnly?: boolean
  /** Turns a picked day into the emitted string; defaults to noon UTC of the day. */
  serializeDate?: (date: Date) => string
  /** IANA time zone used to format the value; defaults to the viewer's zone. */
  timeZone?: string
  /** Shows the full date and time in a tooltip on hover and focus. */
  tooltip?: boolean
  /** `badge` fills the surface; `plain` draws inline text with no fill. */
  variant?: PropertyVariant
  /** Called with the next ISO value, or `null` when cleared. */
  onValueChange?: (value: string | null) => void
}

function formatFullDate(value: string | null, locale: string, timeZone: string | undefined): string | null {
  const date = parseDayOrInstant(value)
  if (!date) return null
  const format = date instanceof Date ? 'dateTimeLong' : 'dateLong'
  return formatDate(date, format, { locale, timeZone })
}

/** A date shown on a surface that opens a calendar. The value is an ISO string, and a picked day is serialized as noon UTC so it reads the same in every time zone. */
export function DateProperty({
  action,
  allowClear = true,
  ariaLabel,
  calendarLocale,
  calendarProps,
  className,
  disabled = false,
  displayLabel,
  dropdownPlacement,
  isOverdue = false,
  labels: labelOverrides,
  locale = 'en-US',
  onValueChange,
  readOnly = false,
  serializeDate = serializeDatePropertyValue,
  timeZone = defaultDateTimeZone,
  tooltip = false,
  value,
  variant = 'badge',
}: Readonly<DatePropertyProps>) {
  const [open, setOpen] = useState(false)
  const selectedDate = parseDatePropertyValue(value)
  const accessibleLabel = ariaLabel ?? defaultPropertyAriaLabels.date
  const labels = resolvePropertyLabels(defaultPropertyLabels.date, labelOverrides)

  const handleChange = (nextValue: string | null, date: Date | null) => {
    if (nextValue !== value) {
      emitChange({ action, onValueChange }, nextValue, {
        date,
        previousValue: value,
      })
    }
    setOpen(false)
  }

  if (!isEditable({ action, onValueChange, readOnly })) {
    return (
      <DatePropertyBadge
        ariaLabel={accessibleLabel}
        className={className}
        displayLabel={displayLabel}
        isOverdue={isOverdue}
        labels={labels}
        locale={locale}
        timeZone={timeZone}
        tooltip={tooltip}
        value={value}
        variant={variant}
      />
    )
  }

  const label = displayLabel ?? formatDateProperty(value, labels.fallback, locale, timeZone)

  return (
    <PropertyCalendarPopover
      ariaLabel={accessibleLabel}
      className={cn(isOverdue && 'font-medium', className)}
      muted={!value}
      clear={allowClear ? { label: labels.clear, onClear: () => handleChange(null, null) } : undefined}
      disabled={disabled}
      dropdownPlacement={dropdownPlacement}
      icon={propertyIcons.date}
      label={label}
      onOpenChange={setOpen}
      open={open}
      overdue={isOverdue}
      tooltip={tooltip ? formatFullDate(value, locale, timeZone) : null}
      variant={variant}
    >
      <Calendar
        defaultMonth={selectedDate ?? undefined}
        locale={calendarLocale}
        mode="single"
        selected={selectedDate ?? undefined}
        onSelect={(date) => {
          if (!date) return
          handleChange(serializeDate(date), date)
        }}
        {...calendarProps}
      />
    </PropertyCalendarPopover>
  )
}

/** The `DateProperty` value on a `badge` surface. */
export function DatePropertyBadge({
  ariaLabel,
  className,
  displayLabel,
  isOverdue = false,
  labels,
  locale = 'en-US',
  timeZone = defaultDateTimeZone,
  tooltip = false,
  value,
  variant = 'badge',
}: Readonly<
  Pick<
    DatePropertyProps,
    | 'ariaLabel'
    | 'className'
    | 'displayLabel'
    | 'isOverdue'
    | 'labels'
    | 'locale'
    | 'timeZone'
    | 'tooltip'
    | 'value'
    | 'variant'
  >
>) {
  const fallback = labels?.fallback ?? defaultPropertyLabels.date.fallback
  const label = displayLabel ?? formatDateProperty(value, fallback, locale, timeZone)
  const fullDate = tooltip ? formatFullDate(value, locale, timeZone) : null

  const DateIcon = propertyIcons.date
  const surface = (
    <PropertySurface
      aria-label={ariaLabel ? `${ariaLabel}: ${label}` : undefined}
      className={cn('max-w-full', isOverdue && 'font-medium', className)}
      data-overdue={isOverdue || undefined}
      data-slot="property-surface"
      muted={!value}
      tabIndex={fullDate ? 0 : undefined}
      variant={variant}
    >
      <DateIcon aria-hidden className="size-4" data-slot="property-icon" />
      <span className="truncate">{label}</span>
    </PropertySurface>
  )

  if (!fullDate) return surface

  return <PropertyTooltip content={fullDate} trigger={surface} />
}
