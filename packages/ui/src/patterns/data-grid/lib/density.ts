import type { RowData } from '@tanstack/react-table'
import type { CollectionDensity } from '../types'
import type { DataGridTable } from './data-grid-features'

export function resolveDensity<TData extends RowData>(
  table: DataGridTable<TData>,
  density: CollectionDensity | undefined,
): CollectionDensity {
  return density ?? table.options.meta?.dataGridDensity ?? 'medium'
}
