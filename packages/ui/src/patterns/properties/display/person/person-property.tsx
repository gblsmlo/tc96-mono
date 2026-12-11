'use client'

import { propertyIcons } from '@tc96/ui/lib/vocabulary'
import { SelectItem } from '@tc96/ui/select'
import { cn } from '@tc96/ui/lib/cn'
import { emitChange, isEditable } from '../../shared/lib/property-change'
import { resolveOption } from '../../shared/lib/property-options'
import type { PropertyChangeContext, PropertySelectDropdownPlacement } from '../../shared/property-catalog'
import { defaultPropertyAriaLabels, defaultPropertyPlaceholders } from '../../shared/property-labels'
import { PropertySelectShell, propertySelectItemClassName } from '../../shared/property-select-shell'
import { PropertySurface, type PropertyVariant } from '../../shared/property-surface'
import {
  PersonAvatar,
  type PersonAvatarSize,
  PersonOptionContent,
  type PersonPropertyOption,
} from './person-option-content'

export type { PersonPropertyOption }

/** Change context of `PersonProperty`: the previous value and the picked option. */
export interface PersonPropertyActionContext<
  TValue extends string = string,
> extends PropertyChangeContext<TValue | null> {
  /** The option the user picked. */
  option: PersonPropertyOption<TValue>
}

/** Props of `PersonProperty`. */
export interface PersonPropertyProps<TValue extends string = string> {
  /** Id of the chosen person, or `null`. */
  value: TValue | null
  /** People that can be chosen. */
  options: readonly PersonPropertyOption<TValue>[]
  /** Called with the picked id and a context that carries `previousValue` and the picked `option`; runs instead of `onValueChange` when both are set. */
  action?: (value: TValue, context: PersonPropertyActionContext<TValue>) => void
  /** Accessible name. The trigger reads `<ariaLabel>: <value>` and a read-only value reads as an image with this name. */
  ariaLabel?: string
  /** Size of the avatar on the surface. */
  avatarSize?: PersonAvatarSize
  /** Classes added to the root element. */
  className?: string
  /** Disables the trigger so it does not open or change. */
  disabled?: boolean
  /** `full` shows the avatar and the name; `avatar` shows the avatar only. */
  display?: 'avatar' | 'full'
  /** Moves the popup against its trigger; each field wins over the display's default. */
  dropdownPlacement?: PropertySelectDropdownPlacement
  /** Text shown while there is no value; it also names the empty add button. */
  placeholder?: string
  /** Shows the value without letting it change. */
  readOnly?: boolean
  /** `badge` fills the surface; `plain` draws inline text with no fill. */
  variant?: PropertyVariant
  /** Called with the next value when the user changes it. */
  onValueChange?: (value: TValue) => void
}

/** One person with an avatar and a name, picked from a list. */
export function PersonProperty<TValue extends string = string>({
  action,
  ariaLabel,
  avatarSize = 'xs',
  className,
  disabled = false,
  display = 'full',
  dropdownPlacement,
  onValueChange,
  options,
  placeholder = defaultPropertyPlaceholders.person,
  readOnly = false,
  value,
  variant = 'badge',
}: Readonly<PersonPropertyProps<TValue>>) {
  const selectedOption = value ? resolveOption(options, value) : null
  const accessibleLabel = ariaLabel ?? defaultPropertyAriaLabels.person

  return (
    <PropertySelectShell
      ariaLabel={`${accessibleLabel}: ${selectedOption?.label ?? placeholder}`}
      className={className}
      disabled={disabled}
      dropdownPlacement={dropdownPlacement}
      items={options}
      itemToStringLabel={(option) => option.label}
      itemToStringValue={(option) => option.value}
      onValueChange={(option) => {
        if (option && option.value !== value) {
          emitChange({ action, onValueChange }, option.value, {
            option,
            previousValue: value,
          })
        }
      }}
      muted={!selectedOption}
      readOnly={!isEditable({ action, onValueChange, readOnly })}
      renderValue={(option) => (
        <PersonPropertyContent avatarSize={avatarSize} display={display} option={option} placeholder={placeholder} />
      )}
      variant={variant}
      value={selectedOption}
    >
      {options.map((option) => (
        <SelectItem aria-label={option.label} key={option.value} className={propertySelectItemClassName} value={option}>
          <PersonPropertyContent option={option} placeholder={placeholder} />
        </SelectItem>
      ))}
    </PropertySelectShell>
  )
}

/** The `PersonProperty` value on a `badge` surface. */
export function PersonPropertyBadge<TValue extends string = string>({
  ariaLabel,
  className,
  display = 'full',
  option,
  placeholder = defaultPropertyPlaceholders.person,
  variant = 'badge',
}: Readonly<{
  ariaLabel?: string
  className?: string
  display?: 'avatar' | 'full'
  option: PersonPropertyOption<TValue> | null
  placeholder?: string
  variant?: PropertyVariant
}>) {
  return (
    <PropertySurface aria-label={ariaLabel} className={cn('max-w-full', className)} muted={!option} variant={variant}>
      <PersonPropertyContent avatarSize="xs" display={display} option={option} placeholder={placeholder} />
    </PropertySurface>
  )
}

function PersonPropertyContent<TValue extends string = string>({
  avatarSize,
  display,
  option,
  placeholder,
}: Readonly<{
  avatarSize?: PersonAvatarSize
  display?: 'avatar' | 'full'
  option: PersonPropertyOption<TValue> | null
  placeholder: string
}>) {
  if (display === 'avatar') {
    return <PersonAvatar option={option} size={avatarSize} />
  }

  if (!option) {
    const AddIcon = propertyIcons.personAdd

    return (
      <span className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
        <AddIcon aria-hidden className="size-4" />
        <span className="truncate">{placeholder}</span>
      </span>
    )
  }

  return <PersonOptionContent option={option} size={avatarSize} />
}
