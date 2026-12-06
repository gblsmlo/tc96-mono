'use client'

import type { Icon as PhosphorIcon } from '@phosphor-icons/react'
import type { ReactNode } from 'react'
import { ViewSettingsSection } from './view-settings'
import { ViewSettingsMultiSubmenu } from './view-settings-multi-submenu'

export interface ViewSettingsFilterOption {
  /** Icon of the option. */
  icon?: ReactNode
  /** Text of the option. */
  label: string
  /** Value stored when the option is checked. */
  value: string
}

export interface ViewSettingsFilter {
  /** Text of the item that clears this filter. */
  allLabel: string
  /** Icon of the filter submenu. */
  icon?: PhosphorIcon
  /** Key of the filter in the values record. */
  id: string
  /** Text of the filter submenu. */
  label: string
  /** Options the user can check. */
  options: readonly ViewSettingsFilterOption[]
}

export type ViewSettingsFilterValues = Readonly<Record<string, readonly string[]>>

export interface ViewSettingsFilterSectionProps {
  /** The filters, one submenu each. */
  filters: readonly ViewSettingsFilter[]
  /** Checked values per filter id. */
  filterValues: ViewSettingsFilterValues
  /** Title of the section. */
  label: string
  /** Called with the next values of every filter. */
  onFilterValuesChange: (values: ViewSettingsFilterValues) => void
}

/** Section with one multi-choice submenu per filter. */
export function ViewSettingsFilterSection({
  filters,
  filterValues,
  label,
  onFilterValuesChange,
}: Readonly<ViewSettingsFilterSectionProps>) {
  const setSelected = (id: string, selected: readonly string[]) =>
    onFilterValuesChange({ ...filterValues, [id]: selected })

  return (
    <ViewSettingsSection label={label}>
      {filters.map((filter) => (
        <ViewSettingsMultiSubmenu
          allLabel={filter.allLabel}
          icon={filter.icon}
          key={filter.id}
          label={filter.label}
          onSelectedChange={(selected) => setSelected(filter.id, selected)}
          options={filter.options}
          selected={filterValues[filter.id] ?? []}
        />
      ))}
    </ViewSettingsSection>
  )
}
