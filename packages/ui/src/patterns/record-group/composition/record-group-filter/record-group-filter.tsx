'use client'

import { ArrowCounterClockwiseIcon, FunnelSimpleIcon, SortAscendingIcon } from '@phosphor-icons/react'
import { Button } from '@tc96/ui/button'
import { Menu, MenuItem, MenuPopup, MenuSeparator, MenuTrigger } from '@tc96/ui/menu'
import type { ReactElement } from 'react'
import { ViewSettingsFilterSection } from '../../../collection-toolbar/view-settings/components/view-settings-filter-section'
import { ViewSettingsSubmenu } from '../../../collection-toolbar/view-settings/components/view-settings-submenu'
import { countActiveRecordGroupFilters, type RecordGroupFilterProps } from '../../core'

/** The filter and sort popover of a group, built from the `ViewSettings` parts. Its trigger shows the number of selected filter values. */
export function RecordGroupFilter({
  clearLabel,
  filterLabel,
  filters = [],
  filterValues = {},
  label,
  onFilterValuesChange,
  onSortChange,
  sortLabel,
  sortOptions,
  sortValue,
}: Readonly<RecordGroupFilterProps>): ReactElement {
  const activeCount = countActiveRecordGroupFilters(filterValues)
  const hasFilters = filters.length > 0
  const hasSort = Boolean(sortOptions?.length)

  return (
    <Menu>
      <MenuTrigger
        aria-label={activeCount ? `${label} (${activeCount})` : label}
        data-active={activeCount ? 'true' : undefined}
        data-slot="record-group-filter-trigger"
        render={<Button size={activeCount ? 'sm' : 'icon-sm'} variant="ghost" />}
      >
        <FunnelSimpleIcon aria-hidden="true" />
        {activeCount ? (
          <span aria-hidden="true" className="tabular-nums">
            {activeCount}
          </span>
        ) : null}
      </MenuTrigger>
      <MenuPopup align="end" aria-label={label} className="w-64" data-slot="record-group-filter">
        {hasFilters ? (
          <ViewSettingsFilterSection
            filters={filters}
            filterValues={filterValues}
            label={filterLabel ?? label}
            onFilterValuesChange={(values) => onFilterValuesChange?.(values)}
          />
        ) : null}
        {hasSort ? (
          <>
            {hasFilters ? <MenuSeparator /> : null}
            <ViewSettingsSubmenu
              icon={SortAscendingIcon}
              label={sortLabel ?? label}
              onValueChange={(value) => onSortChange?.(value)}
              options={sortOptions ?? []}
              value={sortValue}
            />
          </>
        ) : null}
        {hasFilters && clearLabel ? (
          <>
            <MenuSeparator />
            <MenuItem closeOnClick={false} disabled={!activeCount} onClick={() => onFilterValuesChange?.({})}>
              <ArrowCounterClockwiseIcon aria-hidden="true" />
              {clearLabel}
            </MenuItem>
          </>
        ) : null}
      </MenuPopup>
    </Menu>
  )
}
