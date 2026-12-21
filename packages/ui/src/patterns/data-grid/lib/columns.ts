import type { RowData } from '@tanstack/react-table'
import { isGrowColumn } from '../../layout-shared/lib/column-width'
import { type ColumnSizing, NO_COLUMN_SIZING } from './column-layout'
import { NON_NAVIGABLE_COLUMN_IDS } from './constants'
import type { DataGridColumn } from './data-grid-features'

export function isNavigableColumnId(columnId: string) {
  return !NON_NAVIGABLE_COLUMN_IDS.includes(columnId)
}

export function findFirstNavigableColumnIndex<TData extends RowData>(columns: readonly DataGridColumn<TData>[]) {
  return Math.max(
    0,
    columns.findIndex((column) => isNavigableColumnId(column.id)),
  )
}

export function resolveColumnSizing<TData extends RowData>(
  columns: readonly DataGridColumn<TData>[],
  fillColumn: string | false | undefined,
  resizedColumnIds: readonly string[] = [],
): ColumnSizing {
  if (fillColumn === false) return NO_COLUMN_SIZING
  if (fillColumn !== undefined) {
    return { growColumnIds: new Set(), fillColumnId: fillColumn }
  }
  return {
    growColumnIds: new Set(
      columns
        .filter((column) => !column.getIsPinned() && isGrowColumn(column, resizedColumnIds))
        .map((column) => column.id),
    ),
  }
}

export function indexColumns<TData extends RowData>(columns: readonly DataGridColumn<TData>[]) {
  const indexes = new Map<string, number>()
  columns.forEach((column, index) => {
    indexes.set(column.id, index)
  })
  return indexes
}
