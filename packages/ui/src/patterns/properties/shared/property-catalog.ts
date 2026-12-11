import type { IconWeight } from '@phosphor-icons/react'
import type { ComboboxPopup } from '@tc96/ui/combobox'
import type { PropertyTone } from '@tc96/ui/lib/property-tone'
import type { PopoverPopup } from '@tc96/ui/popover'
import type { SelectPopup } from '@tc96/ui/select'
import type { ComponentProps, ComponentType, SVGProps } from 'react'

export { type PropertyTone, propertyToneClassName } from '@tc96/ui/lib/property-tone'

/** An icon component that takes SVG props and an optional Phosphor `weight`; every `@phosphor-icons/react` icon fits it. */
export type PropertyIcon = ComponentType<SVGProps<SVGSVGElement> & { weight?: IconWeight }>

export interface PropertyOption<TValue extends string = string> {
  /** Identifies the option; the display's `value` holds it. */
  value: TValue
  /** Names the option in the list, on the surface and in the change context. */
  label: string
  icon?: PropertyIcon
  /** Colors the icon of a `SelectProperty` option. */
  tone?: PropertyTone
  weight?: IconWeight
}

/** What `action` receives from a single-value display, after the next value. */
export interface PropertyChangeContext<TValue> {
  previousValue: TValue
}

/** What `action` receives from a list display, after the next list. */
export interface PropertyListChangeContext<TItem, TValue> {
  /** The item the change added, or `null`. */
  added: TItem | null
  previousValue: readonly TValue[]
  /** The item the change removed, or `null`. */
  removed: TItem | null
}

/** Placement of a select list: `side`, `align`, `sideOffset`, `alignOffset` and `alignItemWithTrigger`. */
export type PropertySelectDropdownPlacement = Pick<
  ComponentProps<typeof SelectPopup>,
  'align' | 'alignItemWithTrigger' | 'alignOffset' | 'side' | 'sideOffset'
>

/** Placement of a combobox list: `side`, `align`, `sideOffset` and `alignOffset`. */
export type PropertyMultiSelectDropdownPlacement = Pick<
  ComponentProps<typeof ComboboxPopup>,
  'align' | 'alignOffset' | 'side' | 'sideOffset'
>

/** Placement of a popover: `side`, `align`, `sideOffset` and `alignOffset`. */
export type PropertyPopoverDropdownPlacement = Pick<
  ComponentProps<typeof PopoverPopup>,
  'align' | 'alignOffset' | 'side' | 'sideOffset'
>
