'use client'

import type { Icon as PhosphorIcon } from '@phosphor-icons/react'
import {
  MenuGroup,
  MenuGroupLabel,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuSub,
  MenuSubPopup,
  MenuSubTrigger,
} from '@tc96/ui/menu'
import type { ReactElement, ReactNode } from 'react'
import { ViewSettingsLoadingRows } from './view-settings-loading-rows'

export interface ViewSettingsOption<TValue extends string = string> {
  /** Icon of the option. */
  icon?: ReactNode
  /** Text of the option. */
  label: string
  /** Value reported when the option is chosen. */
  value: TValue
}

export interface ViewSettingsSubmenuAll {
  /** Text of the item. */
  label: string
  /** Called when the item is chosen. */
  onSelect: () => void
}

export interface ViewSettingsSubmenuProps<TValue extends string = string> {
  /** Extra item that means every option. */
  all?: ViewSettingsSubmenuAll
  /** Icon of the trigger. */
  icon?: PhosphorIcon
  /** Text of the trigger. */
  label: string
  /** Replaces the options with skeleton rows while they load. */
  loading?: boolean
  /** Called with the chosen option. */
  onValueChange: (value: TValue) => void
  /** Single-choice options. */
  options: readonly ViewSettingsOption<TValue>[]
  /** Chosen option. */
  value?: TValue
}

const allValue = 'all'

/** Submenu of single-choice options for one property of the view. */
export function ViewSettingsSubmenu<TValue extends string = string>({
  all,
  icon: Icon,
  label,
  loading = false,
  onValueChange,
  options,
  value,
}: Readonly<ViewSettingsSubmenuProps<TValue>>): ReactElement {
  const current = options.find((option) => option.value === value)
  const allChecked = Boolean(all) && value === undefined

  return (
    <MenuSub>
      <MenuSubTrigger>
        {current?.icon ?? (Icon ? <Icon aria-hidden="true" /> : null)}
        {label}
        <span className="flex-1 truncate text-end text-muted-foreground" data-slot="view-settings-current-value">
          {current?.label ?? (allChecked ? all?.label : undefined)}
        </span>
      </MenuSubTrigger>
      <MenuSubPopup aria-busy={loading || undefined}>
        {all ? (
          <>
            <MenuGroup>
              <MenuGroupLabel>{label}</MenuGroupLabel>
              <MenuRadioGroup onValueChange={() => all.onSelect()} value={allChecked ? allValue : null}>
                <MenuRadioItem value={allValue}>{all.label}</MenuRadioItem>
              </MenuRadioGroup>
            </MenuGroup>
            <MenuSeparator />
          </>
        ) : null}
        {loading ? (
          <ViewSettingsLoadingRows />
        ) : (
          <MenuRadioGroup onValueChange={(next: TValue) => onValueChange(next)} value={value ?? null}>
            {options.map((option) => (
              <MenuRadioItem key={option.value} value={option.value}>
                {option.icon}
                {option.label}
              </MenuRadioItem>
            ))}
          </MenuRadioGroup>
        )}
      </MenuSubPopup>
    </MenuSub>
  )
}
