'use client'

import {
  type ColumnFiltersState,
  type ColumnOrderState,
  type ColumnPinningState,
  type ColumnSizingState,
  type ColumnVisibilityState,
  type ExpandedState,
  type PaginationState,
  type ReactTable,
  type RowData,
  type RowSelectionState,
  type SortingState,
  type TableOptions,
  useTable,
} from '@tanstack/react-table'
import { createElement, useMemo } from 'react'
import { useControllableTableState } from '../../collection/shared/hooks/use-controllable-table-state'
import { useLatestCallback } from '../../collection/shared/hooks/use-latest-callback'
import { DataGridCell } from '../components/data-grid-cell'
import {
  type DataGridColumnDef,
  type DataGridFeatures,
  type DataGridTableMeta,
  dataGridFeatures,
} from '../lib/data-grid-features'
import type { CollectionDensity, DataGridCellValueChange } from '../types'

/**
 * Options of `useDataGrid`. Each table state has a value and an `on*Change`
 * pair: the value makes it controlled and the callback receives the resolved
 * value. Without the value the hook keeps the state, seeded from
 * `tableOptions.initialState`.
 */
export interface UseDataGridOptions<TData extends RowData> {
  /** Rows to display. */
  data: TData[]
  /**
   * Column definitions. Keep the array referentially stable, since a new one
   * re-renders every row.
   */
  columns: DataGridColumnDef<TData>[]
  /** Stable row id. Needed for selection to survive a data change. */
  getRowId?: (row: TData, index: number) => string
  /** Enables sorting. Defaults to true. */
  enableSorting?: boolean
  /** Enables row selection. Defaults to false. */
  enableRowSelection?: boolean
  /** Enables column resizing. Defaults to true. */
  enableColumnResizing?: boolean
  /** Enables column filters. Defaults to true. */
  enableColumnFilters?: boolean
  /**
   * Paginates the rows client-side. Without it the table yields every row.
   * Defaults to false.
   */
  enablePagination?: boolean
  /**
   * Enables the row tree: sub-rows come from `getSubRows`, ride with their
   * parent and the page counts top-level rows only. Defaults to false.
   */
  enableExpanding?: boolean
  /**
   * Returns the sub-rows of a row. Used only with `enableExpanding`. A new
   * function rebuilds the tree, so pass a stable one.
   */
  getSubRows?: (row: TData, index: number) => TData[] | undefined
  /** Controlled expanded rows. */
  expanded?: ExpandedState
  /** Called with the resolved expanded state. */
  onExpandedChange?: (expanded: ExpandedState) => void
  /** Controlled sorting. */
  sorting?: SortingState
  /** Called with the resolved sorting. */
  onSortingChange?: (sorting: SortingState) => void
  /**
   * Controlled global filter. It holds the search text, or the conditions when
   * `createDataGridConditionFilterFn` is the global filter function.
   */
  globalFilter?: unknown
  /** Called with the resolved global filter. */
  onGlobalFilterChange?: (globalFilter: unknown) => void
  /** Controlled column filters. */
  columnFilters?: ColumnFiltersState
  /** Called with the resolved column filters. */
  onColumnFiltersChange?: (columnFilters: ColumnFiltersState) => void
  /** Controlled column visibility. */
  columnVisibility?: ColumnVisibilityState
  /** Called with the resolved column visibility. */
  onColumnVisibilityChange?: (columnVisibility: ColumnVisibilityState) => void
  /** Controlled column order. */
  columnOrder?: ColumnOrderState
  /** Called with the resolved column order. */
  onColumnOrderChange?: (columnOrder: ColumnOrderState) => void
  /** Controlled column pinning. */
  columnPinning?: ColumnPinningState
  /** Called with the resolved column pinning. */
  onColumnPinningChange?: (columnPinning: ColumnPinningState) => void
  /** Controlled column sizes. */
  columnSizing?: ColumnSizingState
  /** Called with the resolved column sizes. */
  onColumnSizingChange?: (columnSizing: ColumnSizingState) => void
  /** Controlled row selection. */
  rowSelection?: RowSelectionState
  /** Called with the resolved row selection. */
  onRowSelectionChange?: (rowSelection: RowSelectionState) => void
  /** Controlled pagination. Applied only with `enablePagination`. */
  pagination?: PaginationState
  /** Called with the resolved pagination. */
  onPaginationChange?: (pagination: PaginationState) => void
  /** Initial page size. Defaults to 10. */
  pageSize?: number
  /**
   * Row density. Without `onDensityChange` it is only the initial value.
   * Defaults to `short`.
   */
  density?: CollectionDensity
  /** Makes `density` controlled and receives each change. */
  onDensityChange?: (density: CollectionDensity) => void
  /**
   * Called when an editable cell commits a value. It may be inline: the hook
   * keeps the latest function.
   */
  onCellValueChange?: (change: DataGridCellValueChange) => void
  /**
   * Escape hatch merged last into the table options, overriding any option
   * above. `meta` is merged, with the grid keys winning.
   */
  tableOptions?: Partial<TableOptions<DataGridFeatures, TData>>
}

export interface UseDataGridReturn<TData extends RowData> {
  /** TanStack table instance to pass to `DataGrid` and the toolbar parts. */
  table: ReactTable<DataGridFeatures, TData>
}

/**
 * Creates the TanStack table with every feature the grid reads and keeps its
 * state locally unless controlled. Registers `DataGridCell` as the default
 * cell renderer.
 */
export function useDataGrid<TData extends RowData>({
  data,
  columns,
  getRowId,
  enableSorting = true,
  enableRowSelection = false,
  enableColumnResizing = true,
  enableColumnFilters = true,
  enablePagination = false,
  enableExpanding = false,
  getSubRows,
  expanded: controlledExpanded,
  onExpandedChange,
  sorting: controlledSorting,
  onSortingChange,
  globalFilter: controlledGlobalFilter,
  onGlobalFilterChange,
  columnFilters: controlledColumnFilters,
  onColumnFiltersChange,
  columnVisibility: controlledColumnVisibility,
  onColumnVisibilityChange,
  columnOrder: controlledColumnOrder,
  onColumnOrderChange,
  columnPinning: controlledColumnPinning,
  onColumnPinningChange,
  columnSizing: controlledColumnSizing,
  onColumnSizingChange,
  rowSelection: controlledRowSelection,
  onRowSelectionChange,
  pagination: controlledPagination,
  onPaginationChange,
  pageSize = 10,
  density: densityProp = 'short',
  onDensityChange,
  onCellValueChange,
  tableOptions,
}: UseDataGridOptions<TData>): UseDataGridReturn<TData> {
  const initialState = tableOptions?.initialState
  const [sorting, setSorting] = useControllableTableState<SortingState>(
    controlledSorting,
    () => initialState?.sorting ?? [],
    onSortingChange,
  )
  const [globalFilter, setGlobalFilter] = useControllableTableState<unknown>(
    controlledGlobalFilter,
    () => initialState?.globalFilter ?? '',
    onGlobalFilterChange,
  )
  const [columnFilters, setColumnFilters] = useControllableTableState<ColumnFiltersState>(
    controlledColumnFilters,
    () => initialState?.columnFilters ?? [],
    onColumnFiltersChange,
  )
  const [columnVisibility, setColumnVisibility] = useControllableTableState<ColumnVisibilityState>(
    controlledColumnVisibility,
    () => initialState?.columnVisibility ?? {},
    onColumnVisibilityChange,
  )
  const [columnOrder, setColumnOrder] = useControllableTableState<ColumnOrderState>(
    controlledColumnOrder,
    () => initialState?.columnOrder ?? [],
    onColumnOrderChange,
  )
  const [columnPinning, setColumnPinning] = useControllableTableState<ColumnPinningState>(
    controlledColumnPinning,
    () => initialState?.columnPinning ?? { end: [], start: [] },
    onColumnPinningChange,
  )
  const [columnSizing, setColumnSizing] = useControllableTableState<ColumnSizingState>(
    controlledColumnSizing,
    () => initialState?.columnSizing ?? {},
    onColumnSizingChange,
  )
  const [rowSelection, setRowSelection] = useControllableTableState<RowSelectionState>(
    controlledRowSelection,
    () => initialState?.rowSelection ?? {},
    onRowSelectionChange,
  )
  const [pagination, setPagination] = useControllableTableState<PaginationState>(
    controlledPagination,
    () => ({
      pageIndex: initialState?.pagination?.pageIndex ?? 0,
      pageSize: initialState?.pagination?.pageSize ?? pageSize,
    }),
    onPaginationChange,
  )
  const [expanded, handleExpandedChange] = useControllableTableState<ExpandedState>(
    controlledExpanded,
    () => initialState?.expanded ?? {},
    onExpandedChange,
  )
  const [density, setDensity] = useControllableTableState<CollectionDensity>(
    onDensityChange ? densityProp : undefined,
    () => densityProp,
    onDensityChange,
  )

  const defaultColumn = useMemo<Partial<DataGridColumnDef<TData>>>(
    () => ({
      cell: (context) => createElement(DataGridCell<TData>, { context }),
      minSize: 80,
    }),
    [],
  )

  const consumerMeta = tableOptions?.meta
  const fallbackCellValueChange = consumerMeta?.onDataGridCellValueChange
  const hasCellValueChange = Boolean(onCellValueChange ?? fallbackCellValueChange)
  const handleCellValueChange = useLatestCallback((change: DataGridCellValueChange) =>
    (onCellValueChange ?? fallbackCellValueChange)?.(change),
  )
  const paginationRowOffset = enablePagination ? pagination.pageIndex * pagination.pageSize : 0
  const meta = useMemo<DataGridTableMeta>(
    () => ({
      ...consumerMeta,
      dataGridDensity: density,
      dataGridPaginationRowOffset: paginationRowOffset,
      onDataGridCellValueChange: hasCellValueChange ? handleCellValueChange : undefined,
      onDataGridDensityChange: setDensity,
    }),
    [consumerMeta, density, handleCellValueChange, hasCellValueChange, paginationRowOffset, setDensity],
  )

  const treeData = useMemo(
    () => (enableExpanding && getSubRows ? [...data] : data),
    [data, enableExpanding, getSubRows],
  )

  const table = useTable<DataGridFeatures, TData>({
    features: dataGridFeatures,
    data: treeData,
    columns,
    defaultColumn,
    getRowId,
    state: {
      sorting,
      globalFilter,
      columnFilters,
      columnVisibility,
      columnOrder,
      columnPinning,
      columnSizing,
      rowSelection,
      expanded,
      ...(enablePagination ? { pagination } : {}),
    },
    enableSorting,
    enableRowSelection,
    enableColumnResizing,
    enableColumnFilters,
    enableExpanding,
    ...(enableExpanding ? { autoResetExpanded: false, getSubRows, paginateExpandedRows: false } : {}),
    columnResizeMode: 'onChange',
    globalFilterFn: 'includesString',
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange: setColumnVisibility,
    onColumnOrderChange: setColumnOrder,
    onColumnPinningChange: setColumnPinning,
    onColumnSizingChange: setColumnSizing,
    onRowSelectionChange: setRowSelection,
    onExpandedChange: handleExpandedChange,
    onPaginationChange: setPagination,
    manualPagination: !enablePagination,
    ...tableOptions,
    meta,
  })

  return { table }
}
