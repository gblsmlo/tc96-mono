import { propertyIcons } from '@tc96/ui/lib/vocabulary'

;('use client')

import { SelectGroup, SelectGroupLabel, SelectItem } from '@tc96/ui/select'
import { cn } from '@tc96/ui/lib/cn'
import { useState } from 'react'
import { emitChange, isEditable } from '../../shared/lib/property-change'
import {
  type PropertyChangeContext,
  type PropertyOption,
  type PropertySelectDropdownPlacement,
  propertyToneClassName,
} from '../../shared/property-catalog'
import { defaultPropertyLabels, resolvePropertyLabels, type SelectPropertyLabels } from '../../shared/property-labels'
import { PropertySelectShell, propertySelectItemClassName } from '../../shared/property-select-shell'
import type { PropertyVariant } from '../../shared/property-surface'

/** A labelled group of options in a `SelectProperty`. */
export interface SelectPropertyGroup {
  /** Title of the group. */
  label: string
  /** Options of the group. */
  options: readonly PropertyOption[]
}

interface SelectPropertyBaseProps {
  /** Accessible name. The trigger reads `<ariaLabel>: <value>` and a read-only value reads as an image with this name. */
  ariaLabel: string
  /** Value of the chosen option, or `null` when none. */
  value: string | null
  /** Called with the next value and a context that carries `previousValue`; runs instead of `onValueChange` when both are set. */
  action?: (value: string | null, context: PropertyChangeContext<string | null>) => void
  /** Adds an option that clears the value, labelled by `labels.emptyOption`. */
  allowEmpty?: boolean
  /** Classes added to the root element. */
  className?: string
  /** Disables the trigger so it does not open or change. */
  disabled?: boolean
  /** Moves the popup against its trigger; each field wins over the display's default. */
  dropdownPlacement?: PropertySelectDropdownPlacement
  /** Overrides the default texts, merged key by key over `defaultPropertyLabels`. */
  labels?: Partial<SelectPropertyLabels>
  /** Text shown while there is no value; it also names the empty add button. */
  placeholder?: string
  /** Shows the value without letting it change. */
  readOnly?: boolean
  /** `badge` fills the surface; `plain` draws inline text with no fill. */
  variant?: PropertyVariant
  /** Called with the next value, or `null` when the empty option is picked. */
  onValueChange?: (value: string | null) => void
}

/** The options of a `SelectProperty`, either flat in `options` or grouped in `groups`. */
export type SelectPropertyItems =
  | { groups?: undefined; options: readonly PropertyOption[] }
  | { groups: readonly SelectPropertyGroup[]; options?: undefined }

/** Props of `SelectProperty`. */
export type SelectPropertyProps = SelectPropertyBaseProps & SelectPropertyItems

/** One option picked from a list, with an optional icon and tone. A `null` value reads as absent. */
export function SelectProperty({
  action,
  allowEmpty = false,
  ariaLabel,
  className,
  disabled = false,
  dropdownPlacement,
  groups,
  /** Overrides the default texts, merged key by key over `defaultPropertyLabels`. */
  labels: labelOverrides,
  onValueChange,
  options,
  placeholder,
  readOnly = false,
  value,
  variant = 'badge',
}: Readonly<SelectPropertyProps>) {
  const labels = resolvePropertyLabels(defaultPropertyLabels.select, labelOverrides)
  const catalog = groups ? groups.flatMap((group) => group.options) : options
  const selectedOption = value === null ? undefined : catalog.find((o) => o.value === value)
  const emptyOption: PropertyOption | null = allowEmpty
    ? {
        icon: catalog.some((option) => option.icon) ? propertyIcons.empty : undefined,
        label: labels.emptyOption,
        tone: 'neutral',
        value: '',
      }
    : null
  const [chosenEmpty, setChosenEmpty] = useState(false)
  const [seenValue, setSeenValue] = useState(value)
  if (seenValue !== value) {
    setSeenValue(value)
    if (value !== null) setChosenEmpty(false)
  }
  const explicitEmpty = emptyOption !== null && value === null && chosenEmpty
  const absent = value === null && !explicitEmpty

  const currentLabel =
    selectedOption?.label ??
    (explicitEmpty ? emptyOption.label : value === null ? (placeholder ?? labels.fallback) : labels.fallback)

  const accessibleLabel = absent ? ariaLabel : `${ariaLabel}: ${currentLabel}`
  const items = emptyOption ? [emptyOption, ...catalog] : catalog

  return (
    <PropertySelectShell
      ariaLabel={accessibleLabel}
      className={className}
      disabled={disabled}
      dropdownPlacement={dropdownPlacement}
      items={items}
      itemToStringLabel={(option) => option.label}
      itemToStringValue={(option) => option.value}
      muted={absent}
      onValueChange={(option) => {
        if (!option) return
        const next = option.value === '' ? null : option.value
        setChosenEmpty(next === null)
        if (next === value) return
        emitChange({ action, onValueChange }, next, { previousValue: value })
      }}
      readOnly={!isEditable({ action, onValueChange, readOnly })}
      variant={variant}
      renderValue={() => (
        <SelectPropertyContent
          label={currentLabel}
          option={selectedOption ?? (explicitEmpty ? emptyOption : undefined)}
        />
      )}
      value={selectedOption ?? (explicitEmpty ? emptyOption : null)}
    >
      {emptyOption ? (
        <SelectItem className={propertySelectItemClassName} value={emptyOption}>
          <SelectPropertyContent label={emptyOption.label} option={emptyOption} />
        </SelectItem>
      ) : null}
      {groups
        ? groups.map((group) => (
            <SelectGroup key={group.label}>
              <SelectGroupLabel>{group.label}</SelectGroupLabel>
              {group.options.map((option) => (
                <SelectItem key={option.value} className={propertySelectItemClassName} value={option}>
                  <SelectPropertyContent label={option.label} option={option} />
                </SelectItem>
              ))}
            </SelectGroup>
          ))
        : catalog.map((option) => (
            <SelectItem key={option.value} className={propertySelectItemClassName} value={option}>
              <SelectPropertyContent label={option.label} option={option} />
            </SelectItem>
          ))}
    </PropertySelectShell>
  )
}

function SelectPropertyContent({ label, option }: Readonly<{ label: string; option?: PropertyOption }>) {
  const Icon = option?.icon

  return (
    <span className="flex min-w-0 items-center gap-1.5">
      {Icon ? (
        <Icon
          aria-hidden
          className={cn('size-4', option?.tone ? propertyToneClassName[option.tone] : undefined)}
          data-slot="property-icon"
          weight={option?.weight}
        />
      ) : null}
      <span className="truncate">{label}</span>
    </span>
  )
}
