import {
  type Column,
  type ColumnDef,
  columnFilteringFeature,
  columnOrderingFeature,
  columnPinningFeature,
  columnResizingFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  createExpandedRowModel,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFns,
  globalFilteringFeature,
  type Header,
  metaHelper,
  type RowData,
  rowExpandingFeature,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  sortFns,
  type Table,
  tableFeatures,
} from '@tanstack/react-table'
import type { CollectionDensity, DataGridCellValueChange, DataGridColumnMeta } from '../types'

/** Table meta that `useDataGrid` fills and the grid parts read. */
export interface DataGridTableMeta {
  /** Current row density. */
  dataGridDensity?: CollectionDensity
  /**
   * Rows before the current page, used for row positions with server
   * pagination.
   */
  dataGridPaginationRowOffset?: number
  /** Changes the row density. */
  onDataGridDensityChange?: (density: CollectionDensity) => void
  /**
   * Receives the value an editable cell commits. Cells are editable only when
   * it is set.
   */
  onDataGridCellValueChange?: (change: DataGridCellValueChange) => void
}

/**
 * TanStack Table features and row models the grid reads: filtering, sorting,
 * pagination, selection, expanding, visibility, ordering, pinning, sizing and
 * resizing.
 */
export const dataGridFeatures = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  rowPaginationFeature,
  rowSelectionFeature,
  rowExpandingFeature,
  columnVisibilityFeature,
  columnOrderingFeature,
  columnPinningFeature,
  columnSizingFeature,
  columnResizingFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  expandedRowModel: createExpandedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  filterFns,
  sortFns,
  columnMeta: metaHelper<DataGridColumnMeta>(),
  tableMeta: metaHelper<DataGridTableMeta>(),
})

/** Feature set of the grid table. */
export type DataGridFeatures = typeof dataGridFeatures

/** Table instance of the grid. */
export type DataGridTable<TData extends RowData> = Table<DataGridFeatures, TData>

/** Column definition of the grid, whose `meta` is `DataGridColumnMeta`. */
export type DataGridColumnDef<TData extends RowData> = ColumnDef<DataGridFeatures, TData, unknown>

/** Column of the grid table. */
export type DataGridColumn<TData extends RowData> = Column<DataGridFeatures, TData, unknown>

/** Header of the grid table. */
export type DataGridHeader<TData extends RowData> = Header<DataGridFeatures, TData, unknown>
