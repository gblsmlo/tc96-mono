'use client'

import { ColumnsIcon } from '@phosphor-icons/react'
import type { RowData } from '@tanstack/react-table'
import { MenuCheckboxItem, MenuSub, MenuSubPopup, MenuSubTrigger } from '@tc96/ui/menu'
import type React from 'react'
import type { DataGridTable } from '../lib/data-grid-features'
import type { DataGridColumnMeta } from '../types'

/** Props of `DataGridColumnsSubmenu`. */
export interface DataGridColumnsSubmenuProps<TData extends RowData> {
  /** Trigger label. Defaults to `Colunas`. */
  label?: string
  /** Table whose hideable columns are listed. */
  table: DataGridTable<TData>
}

/**
 * Menu submenu with one checkbox per hideable column to toggle its visibility.
 * Renders nothing when no column can be hidden.
 */
export function DataGridColumnsSubmenu<TData extends RowData>({
  label = 'Colunas',
  table,
}: DataGridColumnsSubmenuProps<TData>): React.ReactElement | null {
  const columns = table.getAllLeafColumns().filter((column) => column.getCanHide())
  if (columns.length === 0) return null

  return (
    <MenuSub>
      <MenuSubTrigger>
        <ColumnsIcon aria-hidden="true" />
        {label}
      </MenuSubTrigger>
      <MenuSubPopup>
        {columns.map((column) => {
          const meta = (column.columnDef.meta ?? {}) as DataGridColumnMeta
          return (
            <MenuCheckboxItem
              checked={column.getIsVisible()}
              closeOnClick={false}
              key={column.id}
              onCheckedChange={(checked) => column.toggleVisibility(Boolean(checked))}
            >
              {meta.label ?? column.id}
            </MenuCheckboxItem>
          )
        })}
      </MenuSubPopup>
    </MenuSub>
  )
}
