import type { RowData } from '@tanstack/react-table'
import type { DataGridTable } from './data-grid-features'

export const DEFAULT_LOADING_ROW_COUNT = 5

export function createSkeletonRowIds(count: number) {
  const ids: string[] = []
  for (let position = 1; position <= count; position += 1) {
    ids.push(`skeleton-${position}`)
  }
  return ids
}

export function selfPaginatedPageSize<TData extends RowData>(table: DataGridTable<TData>): number | undefined {
  return table.options.manualPagination ? undefined : table.store.state.pagination.pageSize
}
