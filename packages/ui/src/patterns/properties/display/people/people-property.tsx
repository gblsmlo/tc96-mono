'use client'

import { propertyIcons } from '@tc96/ui/lib/vocabulary'
import { cn } from '@tc96/ui/lib/cn'
import { useMemo } from 'react'
import { emitChange, isEditable } from '../../shared/lib/property-change'
import { resolveOptions } from '../../shared/lib/property-options'
import type { PropertyListChangeContext, PropertyMultiSelectDropdownPlacement } from '../../shared/property-catalog'
import {
  defaultPropertyAriaLabels,
  defaultPropertyLabels,
  defaultPropertyPlaceholders,
  type PeoplePropertyLabels,
  resolvePropertyLabels,
} from '../../shared/property-labels'
import { PropertyMultiSelectShell } from '../../shared/property-multi-select-shell'
import { PropertyRow } from '../../shared/property-row'
import { PropertySurface, type PropertyVariant } from '../../shared/property-surface'
import { PersonAvatar, PersonOptionContent, type PersonPropertyOption } from '../person/person-option-content'

/** Props of `PeopleProperty`. */
export interface PeoplePropertyProps<TValue extends string = string> {
  /** Ids of the chosen people. */
  value: readonly TValue[]
  /** People that can be chosen. */
  options: readonly PersonPropertyOption<TValue>[]
  /** Called with the next ids and a context that carries `added`, `removed` and `previousValue`; runs instead of `onValueChange` when both are set. */
  action?: (value: readonly TValue[], context: PropertyListChangeContext<PersonPropertyOption<TValue>, TValue>) => void
  /** Accessible name. The trigger reads `<ariaLabel>: <value>` and a read-only value reads as an image with this name. */
  ariaLabel?: string
  /** Classes added to the root element. */
  className?: string
  /** Disables the trigger so it does not open or change. */
  disabled?: boolean
  /** `chips` shows a chip per person; `stack` shows an avatar stack. */
  display?: 'chips' | 'stack'
  /** Moves the popup against its trigger; each field wins over the display's default. */
  dropdownPlacement?: PropertyMultiSelectDropdownPlacement
  /** Shows the loading text in the list while the options load. */
  isLoading?: boolean
  /** Overrides the default texts, merged key by key over `defaultPropertyLabels`. */
  labels?: Partial<PeoplePropertyLabels>
  /** Text shown while there is no value; it also names the empty add button. */
  placeholder?: string
  /** Shows the value without letting it change. */
  readOnly?: boolean
  /** `badge` fills the surface; `plain` draws inline text with no fill. */
  variant?: PropertyVariant
  /** Called with the next ids. */
  onValueChange?: (value: readonly TValue[]) => void
}

/** Several people as chips or an avatar stack, with a filterable list to add and remove them. */
export function PeopleProperty<TValue extends string = string>({
  action,
  ariaLabel = defaultPropertyAriaLabels.people,
  className,
  disabled = false,
  display = 'chips',
  dropdownPlacement,
  isLoading = false,
  labels: labelOverrides,
  onValueChange,
  options,
  placeholder = defaultPropertyPlaceholders.people,
  readOnly = false,
  value,
  variant = 'plain',
}: Readonly<PeoplePropertyProps<TValue>>) {
  const labels = resolvePropertyLabels(defaultPropertyLabels.people, labelOverrides)
  const selectedOptions = useMemo(() => resolveOptions(options, value), [options, value])

  const stack =
    display === 'stack' && selectedOptions.length > 1 ? (
      <>
        <span className="flex shrink-0 -space-x-1.5" data-slot="people-stack">
          {selectedOptions.slice(0, 3).map((option) => (
            <PersonAvatar key={option.value} option={option} size="xs" />
          ))}
        </span>
        <span className="truncate tabular-nums">{labels.count(selectedOptions.length)}</span>
      </>
    ) : display === 'stack' && selectedOptions[0] ? (
      <PersonOptionContent option={selectedOptions[0]} size="xs" />
    ) : null
  const AddIcon = propertyIcons.personAdd
  const stackText =
    selectedOptions.length > 1 ? labels.count(selectedOptions.length) : (selectedOptions[0]?.label ?? placeholder)

  if (!isEditable({ action, onValueChange, readOnly })) {
    if (display === 'stack')
      return (
        <PropertyRow
          ariaLabel={ariaLabel}
          className={cn('flex min-w-0', className)}
          data-display={display}
          slot="people-property"
          variant={variant}
        >
          <PropertySurface muted={selectedOptions.length === 0} variant={variant}>
            {stack ?? placeholder}
          </PropertySurface>
        </PropertyRow>
      )
    return (
      <PropertyRow
        ariaLabel={ariaLabel}
        className={cn('flex flex-wrap gap-1.5', className)}
        slot="people-property"
        variant={variant}
      >
        {selectedOptions.length > 0 ? (
          selectedOptions.map((option) => (
            <PropertySurface key={option.value} variant={variant}>
              <PersonOptionContent option={option} size="xs" />
            </PropertySurface>
          ))
        ) : (
          <PropertySurface className="text-muted-foreground" variant={variant}>
            {placeholder}
          </PropertySurface>
        )}
      </PropertyRow>
    )
  }

  return (
    <PropertyRow
      ariaLabel={ariaLabel}
      className={cn(display === 'stack' ? 'flex min-w-0 items-center' : 'w-full', className)}
      data-display={display}
      slot="people-property"
      variant={variant}
    >
      <PropertyMultiSelectShell
        addIcon={propertyIcons.personAdd}
        addLabel={labels.add}
        ariaLabel={ariaLabel}
        disabled={disabled}
        dropdownPlacement={dropdownPlacement}
        emptyLabel={labels.empty}
        isLoading={isLoading}
        loadingLabel={labels.loading}
        onChange={(nextValue, change) => emitChange({ action, onValueChange }, nextValue, change)}
        options={options}
        placeholder={placeholder}
        removeLabel={(option) => `${labels.remove} ${option.label}`}
        renderChip={(option) => <PersonOptionContent option={option} size="xs" />}
        renderOption={(option) => <PersonOptionContent option={option} />}
        renderTrigger={
          display === 'stack'
            ? ({ anchorRef, open }) => (
                <PropertySurface
                  aria-label={`${ariaLabel}: ${stackText}`}
                  muted={selectedOptions.length === 0}
                  render={<button disabled={disabled} onClick={open} ref={anchorRef} type="button" />}
                  className={cn(selectedOptions.length === 0 && 'gap-1.5')}
                  variant={variant}
                >
                  {stack ?? (
                    <>
                      <AddIcon aria-hidden="true" className="size-4" />
                      {placeholder}
                    </>
                  )}
                </PropertySurface>
              )
            : undefined
        }
        selectedOptions={selectedOptions}
        value={value}
        variant={variant}
      />
    </PropertyRow>
  )
}
