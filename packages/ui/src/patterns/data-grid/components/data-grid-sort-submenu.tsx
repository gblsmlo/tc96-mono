'use client'

import { ArrowsDownUpIcon } from '@phosphor-icons/react'
import type { RowData } from '@tanstack/react-table'
import { MenuItem, MenuSeparator, MenuSub, MenuSubPopup, MenuSubTrigger } from '@tc96/ui/menu'
import type React from 'react'
import type { DataGridColumnMeta } from '../types'

/** Structural column `DataGridSortSubmenu` reads. */
export interface DataGridSortColumn {
  /** Column id, used as the label when the column has no `meta.label`. */
  readonly id: string
  /** Column definition whose `meta` supplies the label. */
  readonly columnDef: { readonly meta?: unknown }
  /** Whether the column is listed in the submenu. */
  getCanSort: () => boolean
  /** Sorts the column, descending when true. */
  toggleSorting: (desc?: boolean) => void
}

/** Structural table `DataGridSortSubmenu` reads. */
export interface DataGridSortTable {
  /** Columns the submenu may list. */
  getAllLeafColumns: () => readonly DataGridSortColumn[]
  /** Clears the sorting. */
  resetSorting: () => void
  /**
   * Store holding the sorting state; the clear item shows when it is not
   * empty.
   */
  readonly store: { readonly state: { readonly sorting: readonly unknown[] } }
}

/** Props of `DataGridSortSubmenu`. */
export interface DataGridSortSubmenuProps<_TData extends RowData = RowData> {
  /** Trigger label. Defaults to `Ordenação`. */
  label?: string
  /** Label of the item that clears sorting. Defaults to `Limpar ordenação`. */
  clearLabel?: string
  /**
   * Label of an ascending or descending item, given the column label and
   * direction.
   */
  getOptionLabel?: (columnLabel: string, direction: 'asc' | 'desc') => string
  /** Table whose sortable columns are listed. */
  table: DataGridSortTable
}

const defaultOptionLabel = (columnLabel: string, direction: 'asc' | 'desc') =>
  `${columnLabel}: ${direction === 'asc' ? 'crescente' : 'decrescente'}`

/**
 * Menu submenu with an ascending and a descending item per sortable column,
 * and one to clear sorting when it is active.
 */
export function DataGridSortSubmenu<TData extends RowData>({
  label = 'Ordenação',
  clearLabel = 'Limpar ordenação',
  getOptionLabel = defaultOptionLabel,
  table,
}: DataGridSortSubmenuProps<TData>): React.ReactElement | null {
  const columns = table.getAllLeafColumns().filter((column) => column.getCanSort())
  if (columns.length === 0) return null

  return (
    <MenuSub>
      <MenuSubTrigger>
        <ArrowsDownUpIcon aria-hidden="true" />
        {label}
      </MenuSubTrigger>
      <MenuSubPopup>
        {columns.flatMap((column) => {
          const meta = (column.columnDef.meta ?? {}) as DataGridColumnMeta
          const columnLabel = meta.label ?? column.id
          return [
            <MenuItem key={`${column.id}-asc`} onClick={() => column.toggleSorting(false)}>
              {getOptionLabel(columnLabel, 'asc')}
            </MenuItem>,
            <MenuItem key={`${column.id}-desc`} onClick={() => column.toggleSorting(true)}>
              {getOptionLabel(columnLabel, 'desc')}
            </MenuItem>,
          ]
        })}
        {table.store.state.sorting.length > 0 ? (
          <>
            <MenuSeparator />
            <MenuItem onClick={() => table.resetSorting()}>{clearLabel}</MenuItem>
          </>
        ) : null}
      </MenuSubPopup>
    </MenuSub>
  )
}
