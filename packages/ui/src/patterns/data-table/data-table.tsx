'use client'

import { flexRender, type Row, type RowData } from '@tanstack/react-table'
import { viewStatusLabels } from '@tc96/ui/lib/vocabulary'
import { ScrollArea } from '@tc96/ui/scroll-area'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@tc96/ui/table'
import { cn } from '@tc96/ui/lib/cn'
import { type ComponentProps, type ReactElement, type ReactNode, useRef, useState } from 'react'
import { SelectionActions, type SelectionActionsProp } from '../layout-shared/components/selection-actions'
import { useCollapsedGroups } from '../layout-shared/hooks/use-collapsed-groups'
import { useEndReached } from '../layout-shared/hooks/use-end-reached'
import { useLatestCallback } from '../layout-shared/hooks/use-latest-callback'
import { scrollbarInsetStyle, useScrollbarInsets } from '../layout-shared/hooks/use-scrollbar-insets'
import { collectionHeaderTableSurfaceClass } from '../layout-shared/lib/collection-header'
import { DEFAULT_END_REACHED_THRESHOLD } from '../layout-shared/lib/end-reached'
import { isRowReorderActive } from '../layout-shared/lib/row-reorder'
import { DEFAULT_LOADING_ROWS } from '../layout-shared/lib/skeleton-keys'
import type { CollectionViewEndReachedProps, CollectionViewStatusProps } from '../layout-shared/types/view-status'
import {
  aggregate,
  type DataTableAggregation,
  type DataTableAggregationLabels,
  type DataTableAggregations,
  type DataTableColumnMeta,
  defaultAggregationLabels,
} from './data-table-aggregation'
import { DataTableAggregationCell, DataTableAggregationPlaceholder } from './data-table-aggregation-cell'
import { columnAlignClass } from './data-table-align'
import { DataTableBody } from './data-table-body'
import {
  DataTableColGroup,
  EXPAND_SLOT_INSET_CLASS,
  FIXED_TABLE_CLASS,
  GROUP_LABEL_INSET_CLASS,
  groupLabelInsetColumnId,
  NON_LABEL_COLUMN_IDS,
  tableMinWidthOf,
} from './data-table-col-group'
import type { DataTableFeatures, DataTableTable } from './data-table-features'
import type { DataTableGroupCellContext } from './data-table-group-row'
import { DataTableResizeHandle } from './data-table-resize-handle'
import { type DataTableRowSkeletonAnatomy, DataTableSkeletonRows } from './data-table-skeleton-rows'
import type {
  CollectionDensity,
  DataTableRowDragAnnouncements,
  DataTableRowMove,
  DataTableTableMeta,
} from './data-table-types'
import { useHorizontalOverflow } from './use-horizontal-overflow'

export type { DataTableRowSkeletonAnatomy } from './data-table-skeleton-rows'

/** Action bar shown while rows are selected: a node, or a function of the selection (`selectedRows`, `selectedCount`, `clearSelection`). */
export type DataTableSelectionActionsProp<TData extends RowData> = SelectionActionsProp<TData>

/** Props of `DataTable`. Also accepts the props of the root `table` element, except `children`. */
export interface DataTableProps<TData extends RowData>
  extends
    Omit<ComponentProps<'table'>, 'children'>,
    CollectionViewStatusProps<DataTableRowSkeletonAnatomy>,
    CollectionViewEndReachedProps {
  /** Table instance returned by `useDataTable`. */
  table: DataTableTable<TData>
  /** Draws the frame around the table, the same frame DataGrid uses. */
  bordered?: boolean
  /** Controlled footer aggregation per column id. Columns declare their options in `meta.aggregations`. */
  aggregations?: DataTableAggregations
  /** Initial aggregation per column id when `aggregations` is not controlled. */
  defaultAggregations?: DataTableAggregations
  /** Called with the full aggregation map when a footer menu choice changes. */
  onAggregationsChange?: (aggregations: DataTableAggregations) => void
  /** Overrides the footer menu texts (`count`, `none`, `sum`, `trigger`). */
  aggregationLabels?: Partial<DataTableAggregationLabels>
  /** Makes each row open: adds a button in the first cell that covers the row and calls this with the row. */
  onRowOpen?: (row: Row<DataTableFeatures, TData>) => void
  /** Accessible name of a row's open button. */
  getRowOpenLabel?: (row: Row<DataTableFeatures, TData>) => string
  /** Returns `false` for rows that lead nowhere; they render without the open button. */
  getRowCanOpen?: (row: Row<DataTableFeatures, TData>) => boolean
  /** Row padding step. Falls back to the density kept in the table meta by `useDataTable`; without either, `medium`. */
  density?: CollectionDensity
  /** Action bar floating at the bottom while rows are selected. */
  selectionActions?: DataTableSelectionActionsProp<TData>
  /** Group key of a row. Consecutive rows with the same key render under one group row; `null` joins the open group. */
  getRowGroup?: (row: TData) => string | null
  /** Rows for which it returns `true` render first, in a body that stays under the header while the other rows scroll. Row reorder is off while it is passed. */
  getRowSticky?: (row: TData) => boolean
  /** Visible name of a group. Receives the key from `getRowGroup`. Defaults to the key. Collapsed ids stay the key. */
  getGroupLabel?: (group: string) => string
  /** Controlled ids of the collapsed groups. */
  collapsedGroupIds?: readonly string[]
  /** Initially collapsed group ids when `collapsedGroupIds` is not controlled. */
  defaultCollapsedGroupIds?: readonly string[]
  /** Called with the collapsed group ids after a group toggles or collapse all runs. */
  onCollapsedGroupIdsChange?: (groupIds: readonly string[]) => void
  /** Renders the content of a group row's cell per visible column; without it the label spans every column. */
  renderGroupCell?: (context: DataTableGroupCellContext<TData>) => ReactNode
  /** Accessible name of a group's toggle. Receives the visible name. Defaults to `Expandir` or `Recolher` plus that name. */
  getGroupToggleLabel?: (group: string, collapsed: boolean) => string
  /** Icon shown before a group's label, from the group returned by `getRowGroup`. */
  getGroupIcon?: (group: string) => ReactNode
  /** Enables row reorder and reports each move. Handles render disabled while grouped, sorted or `loading`. */
  onRowMove?: (move: DataTableRowMove) => void
  /** Spoken texts of the row drag. */
  rowDragAnnouncements?: DataTableRowDragAnnouncements
}

const NO_GROUPS: readonly string[] = []
const FALLBACK_ROW_HEIGHT_PX = 40

const DENSITY_CLASS: Record<CollectionDensity, string> = {
  comfortable:
    '[&_tbody_tr:not([data-slot=data-table-group-row])>td]:h-14 [&_tbody_tr:not([data-slot=data-table-group-row])>td]:py-1.5',
  compact:
    '[&_tbody_tr:not([data-slot=data-table-group-row])>td]:h-9 [&_tbody_tr:not([data-slot=data-table-group-row])>td]:py-0',
  medium:
    '[&_tbody_tr:not([data-slot=data-table-group-row])>td]:h-11 [&_tbody_tr:not([data-slot=data-table-group-row])>td]:py-1',
}

const ariaSortOf = (sorted: false | 'asc' | 'desc') =>
  sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : undefined

const columnMetaOf = <TData,>(column: { columnDef: { meta?: unknown } }): DataTableColumnMeta<TData> =>
  (column.columnDef.meta ?? {}) as DataTableColumnMeta<TData>

/** Read-mostly table over a `useDataTable` instance, with sticky header and footer, loading and empty states, aggregations, groups, row open and reorder. Scrolls itself inside a bounded flex column. */
export function DataTable<TData extends RowData>({
  table,
  loading = false,
  loadingAnatomy = {},
  loadingCount: loadingCountProp,
  loadingLabel = viewStatusLabels.loadingRow,
  emptyMessage = viewStatusLabels.empty,
  bordered = true,
  aggregations: controlledAggregations,
  defaultAggregations = {},
  onAggregationsChange,
  aggregationLabels,
  onRowOpen,
  getRowOpenLabel,
  getRowCanOpen,
  density: densityProp,
  selectionActions,
  getRowGroup,
  getRowSticky,
  getGroupLabel,
  collapsedGroupIds: controlledCollapsedGroupIds,
  defaultCollapsedGroupIds = NO_GROUPS,
  onCollapsedGroupIdsChange,
  renderGroupCell,
  getGroupToggleLabel,
  getGroupIcon,
  onRowMove,
  rowDragAnnouncements,
  onEndReached,
  endReachedThreshold = DEFAULT_END_REACHED_THRESHOLD,
  loadingMore = false,
  loadingMoreRowCount = 3,
  className,
  style,
  ...props
}: DataTableProps<TData>): ReactElement {
  const [uncontrolledAggregations, setUncontrolledAggregations] = useState<DataTableAggregations>(defaultAggregations)
  const aggregations = controlledAggregations ?? uncontrolledAggregations
  const labels = { ...defaultAggregationLabels, ...aggregationLabels }
  const changeAggregation = (columnId: string, aggregation: DataTableAggregation | null) => {
    const next = { ...aggregations, [columnId]: aggregation }
    if (controlledAggregations === undefined) setUncontrolledAggregations(next)
    onAggregationsChange?.(next)
  }
  const rows = table.getRowModel().rows
  const visibleColumns = table.getVisibleLeafColumns()
  const columnCount = visibleColumns.length
  const resizable = Boolean(table.options.enableColumnResizing)
  const resizedColumnIds = Object.keys(table.store.state.columnSizing)
  const meta = table.options.meta
  const loadingCount = loadingCountProp ?? DEFAULT_LOADING_ROWS
  const aggregatedRows: Row<DataTableFeatures, TData>[] = table.getPrePaginatedRowModel().rows
  const mountsAggregations = loading || aggregatedRows.length > 0
  const hasFooter = table
    .getAllLeafColumns()
    .some(
      (column) => column.columnDef.footer || (mountsAggregations && columnMetaOf<TData>(column).aggregations?.length),
    )
  const density = densityProp ?? (meta as DataTableTableMeta | undefined)?.dataGridDensity ?? 'medium'
  const { collapsedGroupIds, setGroupCollapsed } = useCollapsedGroups({
    controlled: controlledCollapsedGroupIds,
    defaultValue: defaultCollapsedGroupIds,
    onChange: onCollapsedGroupIdsChange,
  })
  const onToggleGroup = useLatestCallback(setGroupCollapsed)
  const groupInsetColumnId = getRowGroup ? groupLabelInsetColumnId(visibleColumns) : undefined
  const expandInsetColumnId =
    table.options.enableExpanding === true
      ? visibleColumns.find((column) => !NON_LABEL_COLUMN_IDS.includes(column.id))?.id
      : undefined
  const reorderActive = isRowReorderActive({
    enabled: Boolean(onRowMove) && !getRowSticky,
    grouped: Boolean(getRowGroup),
    loading: loading,
    sorted: table.store.state.sorting.length > 0,
    virtualized: false,
  })
  const loadingMoreCount = loadingMore && !loading && rows.length > 0 ? loadingMoreRowCount : 0
  const [scrollContainerRef, overflow] = useHorizontalOverflow<HTMLDivElement>()
  useEndReached({
    enabled: Boolean(onEndReached) && !loading,
    loadingMore: loadingMoreCount > 0,
    measure: (viewport) => ({
      bottomInset: viewport.querySelector('[data-slot="table-footer"]')?.getBoundingClientRect().height ?? 0,
      rowHeight: viewport.querySelector('tbody tr')?.getBoundingClientRect().height || FALLBACK_ROW_HEIGHT_PX,
    }),
    onEndReached,
    rowCount: table.options.data.length,
    scrollRef: scrollContainerRef,
    threshold: endReachedThreshold,
  })
  const scrollAreaRef = useRef<HTMLDivElement>(null)
  useScrollbarInsets(scrollAreaRef, '[data-slot="table-header"]', '[data-slot="table-footer"]', hasFooter)

  return (
    <div
      className="group/data-table relative flex min-h-0 min-w-0 flex-1 flex-col"
      data-overflow-end={overflow.end || undefined}
      data-overflow-start={overflow.start || undefined}
      data-slot="data-table"
    >
      <ScrollArea
        className={cn('relative flex size-auto min-h-0 flex-1 flex-col', bordered && 'rounded-md border bg-background')}
        clampContentMinWidth={false}
        ref={scrollAreaRef}
        verticalScrollbarProps={{ style: scrollbarInsetStyle }}
        viewportProps={{
          className: 'h-auto min-h-0 flex-1',
          'data-slot': 'data-table-viewport',
          ref: scrollContainerRef,
        }}
      >
        <Table
          aria-busy={loading || loadingMoreCount > 0 || undefined}
          data-density={density}
          render={<div className="overflow-x-visible!" data-bordered={bordered ? '' : undefined} />}
          className={cn(FIXED_TABLE_CLASS, DENSITY_CLASS[density], className)}
          style={{
            minWidth: tableMinWidthOf(visibleColumns, resizedColumnIds),
            ...style,
          }}
          {...props}
        >
          <DataTableColGroup columns={visibleColumns} resizedColumnIds={resizedColumnIds} />
          <TableHeader className={cn('sticky top-0 z-10', collectionHeaderTableSurfaceClass)}>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead
                    aria-sort={ariaSortOf(header.column.getIsSorted())}
                    className={
                      cn(
                        resizable && 'relative',
                        columnAlignClass(header.column),
                        header.column.id === groupInsetColumnId && GROUP_LABEL_INSET_CLASS,
                        header.column.id === expandInsetColumnId && EXPAND_SLOT_INSET_CLASS,
                      ) || undefined
                    }
                    key={header.id}
                  >
                    {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                    {resizable &&
                    !header.isPlaceholder &&
                    header.subHeaders.length === 0 &&
                    header.column.getCanResize() ? (
                      <DataTableResizeHandle header={header} table={table} />
                    ) : null}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          {loading ? (
            <TableBody>
              <DataTableSkeletonRows
                label={loadingLabel}
                anatomy={loadingAnatomy}
                columns={visibleColumns}
                insetColumnId={groupInsetColumnId}
                rowCount={loadingCount}
                scope="loading"
              />
            </TableBody>
          ) : rows.length ? (
            <DataTableBody
              collapsedGroupIds={collapsedGroupIds}
              getGroupIcon={getGroupIcon}
              getGroupLabel={getGroupLabel}
              getGroupToggleLabel={getGroupToggleLabel}
              getRowCanOpen={getRowCanOpen}
              getRowGroup={getRowGroup}
              getRowSticky={getRowSticky}
              insetColumnId={groupInsetColumnId}
              getRowOpenLabel={getRowOpenLabel}
              loadingMore={
                loadingMoreCount > 0 ? (
                  <DataTableSkeletonRows
                    label={loadingLabel}
                    anatomy={loadingAnatomy}
                    columns={visibleColumns}
                    insetColumnId={groupInsetColumnId}
                    loadingMore
                    rowCount={loadingMoreCount}
                    scope="loading-more"
                  />
                ) : null
              }
              meta={meta}
              onRowOpen={onRowOpen}
              onRowMove={onRowMove}
              onToggleGroup={onToggleGroup}
              renderGroupCell={renderGroupCell}
              reorderActive={reorderActive}
              rowDragAnnouncements={rowDragAnnouncements}
              rows={rows}
              table={table}
              visibleColumns={visibleColumns}
            />
          ) : (
            <TableBody>
              <TableRow>
                <TableCell className="h-24 text-center" colSpan={columnCount}>
                  {emptyMessage}
                </TableCell>
              </TableRow>
            </TableBody>
          )}
          {hasFooter ? (
            <TableFooter className="sticky bottom-0 z-10">
              {table.getFooterGroups().map((footerGroup) => (
                <TableRow className="group/footer" key={footerGroup.id}>
                  {footerGroup.headers.map((header) => {
                    const { column } = header
                    const meta = columnMetaOf<TData>(column)
                    const options = meta.aggregations ?? []
                    const selected = aggregations[column.id] ?? null
                    const aggregation = selected && options.includes(selected) ? selected : null
                    const result =
                      aggregation === null
                        ? 0
                        : aggregate(aggregatedRows, aggregation, (row) =>
                            meta.getAggregationValue ? meta.getAggregationValue(row.original) : row.getValue(column.id),
                          )

                    const content = header.isPlaceholder ? null : options.length === 0 ? (
                      flexRender(column.columnDef.footer, header.getContext())
                    ) : loading ? (
                      <DataTableAggregationPlaceholder align={meta.align} empty={aggregation === null} />
                    ) : mountsAggregations ? (
                      <DataTableAggregationCell
                        align={meta.align}
                        labels={labels}
                        onValueChange={(next) => changeAggregation(column.id, next)}
                        options={options}
                        result={
                          aggregation === null
                            ? null
                            : (meta.formatAggregation?.(result, aggregation) ?? String(result))
                        }
                        value={aggregation}
                      />
                    ) : null

                    return <TableCell key={header.id}>{content}</TableCell>
                  })}
                </TableRow>
              ))}
            </TableFooter>
          ) : null}
        </Table>
      </ScrollArea>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-px start-px w-10 rounded-s-md bg-linear-to-r from-background to-transparent opacity-0 transition-opacity group-data-overflow-start/data-table:opacity-100 rtl:bg-linear-to-l"
        data-slot="data-table-overflow-start"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-px end-px w-10 rounded-e-md bg-linear-to-l from-background to-transparent opacity-0 transition-opacity group-data-overflow-end/data-table:opacity-100 rtl:bg-linear-to-r"
        data-slot="data-table-overflow-end"
      />
      <SelectionActions selectionActions={selectionActions} slot="data-table-selection-actions" table={table} />
    </div>
  )
}
