'use client'

import type { Icon as PhosphorIcon } from '@phosphor-icons/react'
import {
  MenuCheckboxItem,
  MenuGroup,
  MenuGroupLabel,
  MenuSeparator,
  MenuSub,
  MenuSubPopup,
  MenuSubTrigger,
} from '@tc96/ui/menu'
import type { ReactElement, ReactNode } from 'react'
import { ViewSettingsLoadingRows } from './view-settings-loading-rows'

export interface ViewSettingsMultiSubmenuOption {
  icon?: ReactNode
  label: string
  value: string
}

export interface ViewSettingsMultiSubmenuProps {
  allLabel?: string
  icon?: PhosphorIcon
  label: string
  loading?: boolean
  onSelectedChange: (selected: readonly string[]) => void
  options: readonly ViewSettingsMultiSubmenuOption[]
  selected: readonly string[]
}

const toggle = (selected: readonly string[], value: string) =>
  selected.includes(value) ? selected.filter((item) => item !== value) : [...selected, value]

export function ViewSettingsMultiSubmenu({
  allLabel,
  icon: Icon,
  label,
  loading = false,
  onSelectedChange,
  options,
  selected,
}: Readonly<ViewSettingsMultiSubmenuProps>): ReactElement {
  return (
    <MenuSub>
      <MenuSubTrigger>
        {Icon ? <Icon aria-hidden="true" /> : null}
        {label}
      </MenuSubTrigger>
      <MenuSubPopup aria-busy={loading || undefined}>
        <MenuGroup>
          <MenuGroupLabel>{label}</MenuGroupLabel>
          {allLabel ? (
            <>
              <MenuCheckboxItem
                checked={selected.length === 0}
                closeOnClick={false}
                onCheckedChange={() => onSelectedChange([])}
              >
                {allLabel}
              </MenuCheckboxItem>
              <MenuSeparator />
            </>
          ) : null}
          {loading ? (
            <ViewSettingsLoadingRows />
          ) : (
            options.map((option) => (
              <MenuCheckboxItem
                checked={selected.includes(option.value)}
                closeOnClick={false}
                key={option.value}
                onCheckedChange={() => onSelectedChange(toggle(selected, option.value))}
              >
                {option.icon}
                {option.label}
              </MenuCheckboxItem>
            ))
          )}
        </MenuGroup>
      </MenuSubPopup>
    </MenuSub>
  )
}
