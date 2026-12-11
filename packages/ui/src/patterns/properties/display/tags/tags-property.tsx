'use client'

import { propertyIcons } from '@tc96/ui/lib/vocabulary'
import { cn } from '@tc96/ui/lib/cn'
import { useMemo } from 'react'
import { emitChange, isEditable } from '../../shared/lib/property-change'
import { resolveOptions } from '../../shared/lib/property-options'
import type {
  PropertyListChangeContext,
  PropertyMultiSelectDropdownPlacement,
  PropertyOption,
} from '../../shared/property-catalog'
import {
  defaultPropertyAriaLabels,
  defaultPropertyLabels,
  defaultPropertyPlaceholders,
  resolvePropertyLabels,
  type TagsPropertyLabels,
} from '../../shared/property-labels'
import { PropertyMultiSelectShell } from '../../shared/property-multi-select-shell'
import { PropertyRow } from '../../shared/property-row'
import { PropertySurface, type PropertyVariant } from '../../shared/property-surface'

const TagIcon = propertyIcons.tags

/** Props of `TagsProperty`. */
export interface TagsPropertyProps<TValue extends string = string> {
  /** Values of the chosen tags. */
  value: readonly TValue[]
  /** Tags that can be chosen. */
  options: readonly PropertyOption<TValue>[]
  /** Called with the next values and a context that carries `added`, `removed` and `previousValue`; runs instead of `onValueChange` when both are set. */
  action?: (value: readonly TValue[], context: PropertyListChangeContext<PropertyOption<TValue>, TValue>) => void
  /** Accessible name. The trigger reads `<ariaLabel>: <value>` and a read-only value reads as an image with this name. */
  ariaLabel?: string
  /** Classes added to the root element. */
  className?: string
  /** Disables the trigger so it does not open or change. */
  disabled?: boolean
  /** `chips` shows a chip per tag; `count` shows a single trigger with the number of tags. */
  display?: 'chips' | 'count'
  /** Moves the popup against its trigger; each field wins over the display's default. */
  dropdownPlacement?: PropertyMultiSelectDropdownPlacement
  /** Shows the loading text in the list while the options load. */
  isLoading?: boolean
  /** Overrides the default texts, merged key by key over `defaultPropertyLabels`. */
  labels?: Partial<TagsPropertyLabels>
  /** Text shown while there is no value; it also names the empty add button. */
  placeholder?: string
  /** Shows the value without letting it change. */
  readOnly?: boolean
  /** `badge` fills the surface; `plain` draws inline text with no fill. */
  variant?: PropertyVariant
  /** Called with the next values. */
  onValueChange?: (value: readonly TValue[]) => void
}

/** Several options as chips or a count, with a filterable list to add and remove them. */
export function TagsProperty<TValue extends string = string>({
  action,
  ariaLabel = defaultPropertyAriaLabels.tags,
  className,
  disabled = false,
  display = 'chips',
  dropdownPlacement,
  isLoading = false,
  labels: labelOverrides,
  onValueChange,
  options,
  placeholder = defaultPropertyPlaceholders.tags,
  readOnly = false,
  value,
  variant = 'plain',
}: Readonly<TagsPropertyProps<TValue>>) {
  const labels = resolvePropertyLabels(defaultPropertyLabels.tags, labelOverrides)
  const selectedOptions = useMemo(() => resolveOptions(options, value), [options, value])

  const countText = labels.count(selectedOptions.length)

  if (!isEditable({ action, onValueChange, readOnly })) {
    return (
      <PropertyRow
        ariaLabel={ariaLabel}
        className={cn('flex flex-wrap gap-1', className)}
        data-display={display}
        slot="tags-property"
        variant={variant}
      >
        {display === 'count' ? (
          <PropertySurface muted={selectedOptions.length === 0} variant={variant}>
            <TagIcon aria-hidden="true" className="size-4 shrink-0" />
            <span className="tabular-nums">{countText}</span>
          </PropertySurface>
        ) : selectedOptions.length > 0 ? (
          selectedOptions.map((option) => (
            <PropertySurface key={option.value} variant={variant}>
              {option.label}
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
    <div
      className={cn(display === 'count' ? 'flex min-w-0 items-center' : 'min-w-0 w-full', className)}
      data-display={display}
      data-slot="tags-property"
      data-variant={variant}
    >
      <PropertyMultiSelectShell
        addIcon={TagIcon}
        addLabel={labels.add}
        ariaLabel={ariaLabel}
        disabled={disabled}
        dropdownPlacement={dropdownPlacement}
        emptyLabel={labels.empty}
        isLoading={isLoading}
        loadingLabel={labels.loading}
        onChange={(nextValue, change) => emitChange({ action, onValueChange }, nextValue, change)}
        options={options}
        placeholder={labels.add}
        removeLabel={(option) => `${labels.remove} ${option.label}`}
        renderOption={(option) => option.label}
        renderTrigger={
          display === 'count'
            ? ({ anchorRef, open }) => (
                <PropertySurface
                  aria-label={`${ariaLabel}: ${countText}`}
                  muted={selectedOptions.length === 0}
                  render={<button disabled={disabled} onClick={open} ref={anchorRef} type="button" />}
                  variant={variant}
                >
                  <TagIcon aria-hidden="true" className="size-4 shrink-0" />
                  <span className="tabular-nums">{countText}</span>
                </PropertySurface>
              )
            : undefined
        }
        selectedOptions={selectedOptions}
        value={value}
        variant={variant}
      />
    </div>
  )
}
