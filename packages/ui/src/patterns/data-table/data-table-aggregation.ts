import type { ReactNode } from 'react'
import type { ColumnWidthMeta } from '../layout-shared/lib/column-width'
import type { EditableCellMeta } from '../layout-shared/lib/editable-cell'
import type { CellSkeletonShape } from '../layout-shared/types/cell-skeleton'
import type { DataTableAlign } from './data-table-types'

/** Footer calculation of a column: row count or sum of its numeric values. */
export type DataTableAggregation = 'count' | 'sum'

/** Chosen aggregation per column id; `null` means none. */
export type DataTableAggregations = Readonly<Record<string, DataTableAggregation | null>>

/** Texts of the footer aggregation menu. */
export interface DataTableAggregationLabels {
  /** Option that counts rows. */
  count: string
  /** Option that clears the aggregation. */
  none: string
  /** Option that sums the column values. */
  sum: string
  /** Label of the menu trigger. */
  trigger: string
}

/** Typed `meta` of a DataTable column; use it with `satisfies` on the column definition. */
export interface DataTableColumnMeta<TData> extends EditableCellMeta, ColumnWidthMeta {
  /** Aggregations offered in the footer menu of this column; replaces its `footer`. */
  aggregations?: readonly DataTableAggregation[]
  /** Aligns the header and every body cell of the column. Without it no class is added. */
  align?: DataTableAlign
  /** Renders the cell as an editable input. Needs `onCellValueChange` on `useDataTable`. */
  editable?: boolean
  /** Input kind of an editable cell. `number` uses a numeric input. Defaults to `text`. */
  variant?: 'text' | 'number'
  /** Formats an aggregated value for the footer. */
  formatAggregation?: (value: number, aggregation: DataTableAggregation) => ReactNode
  /** Reads the number a row adds to the sum. Without it, the column value is used. */
  getAggregationValue?: (row: TData) => number | null | undefined
  /** Column name in the columns submenu and in editable cell names. Falls back to the column id. */
  label?: string
  /** Placeholder of this column's cells while the table is `loading` or `loadingMore`. Without it the cell follows `loadingAnatomy`: `title` in the first column with an accessor when `lines` is 2, otherwise `control` or `text` from `cell`. */
  skeleton?: CellSkeletonShape
}

export const defaultAggregationLabels: DataTableAggregationLabels = {
  count: 'Contagem',
  none: 'Nenhum',
  sum: 'Soma',
  trigger: 'Calcular',
}

export function aggregate<TRow>(
  rows: readonly TRow[],
  aggregation: DataTableAggregation,
  readValue: (row: TRow) => unknown,
): number {
  if (aggregation === 'count') return rows.length
  return rows.reduce((total, row) => {
    const value = readValue(row)
    return typeof value === 'number' && Number.isFinite(value) ? total + value : total
  }, 0)
}
