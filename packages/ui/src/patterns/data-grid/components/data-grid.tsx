// biome-ignore-all lint/a11y/useSemanticElements: a virtualizable spreadsheet uses the WAI-ARIA grid pattern instead of table layout elements

'use client'

import type { RowData } from '@tanstack/react-table'
import { viewStatusLabels } from '@tc96/ui/lib/vocabulary'
import { type ReactNode, useMemo, useRef } from 'react'
import { useCollapsedGroups } from '../../layout-shared/hooks/use-collapsed-groups'
import { useLatestCallback } from '../../layout-shared/hooks/use-latest-callback'
import { useLoadingRowCount } from '../../layout-shared/hooks/use-loading-row-count'
import { scrollbarInsetStyle, useScrollbarInsets } from '../../layout-shared/hooks/use-scrollbar-insets'
import { DEFAULT_END_REACHED_THRESHOLD } from '../../layout-shared/lib/end-reached'
import { isRowReorderActive } from '../../layout-shared/lib/row-reorder'
import type { CollectionViewEndReachedProps, CollectionViewStatusProps } from '../../layout-shared/types/view-status'
import { useColumnLayouts } from '../hooks/use-column-layouts'
import { useDataGridCellEvents } from '../hooks/use-data-grid-cell-events'
import { useDataGridCellSelection } from '../hooks/use-data-grid-cell-selection'
import { useDataGridDragScroll } from '../hooks/use-data-grid-drag-scroll'
import { useDataGridEndReached } from '../hooks/use-data-grid-end-reached'
import { useDataGridFocus } from '../hooks/use-data-grid-focus'
import { DataGridRowContext } from '../hooks/use-data-grid-row-context'
import { useDataGridRows } from '../hooks/use-data-grid-rows'
import { useDataGridVirtualizer } from '../hooks/use-data-grid-virtualizer'
import { gridMinWidthOf } from '../lib/column-layout'
import { findFirstNavigableColumnIndex, indexColumns, resolveColumnSizing } from '../lib/columns'
import { ROW_HEIGHT } from '../lib/constants'
import type { DataGridTable } from '../lib/data-grid-features'
import { resolveDensity } from '../lib/density'
import { DEFAULT_LOADING_ROW_COUNT, selfPaginatedPageSize } from '../lib/skeleton'
import type { CollectionDensity, DataGridRowDragAnnouncements, DataGridRowMove } from '../types'
import { DataGridAddRow } from './data-grid-add-row'
import { DataGridBody } from './data-grid-body'
import { DataGridColumnHeader } from './data-grid-column-header'
import type { DataGridColumnMenuLabels } from './data-grid-column-menu'
import { DataGridFooter } from './data-grid-footer'
import { DataGridFrame } from './data-grid-frame'
import type { DataGridGroupCellContext } from './data-grid-group-row'
import { DataGridHeaderRows } from './data-grid-header-rows'
import { DataGridPagination } from './data-grid-pagination'
import { DataGridRowReorder } from './data-grid-row-reorder'
import { DataGridSelectionActions, type DataGridSelectionActionsProp } from './data-grid-selection-actions'
import type { DataGridRowSkeletonAnatomy } from './data-grid-skeleton-rows'

/**
 * Props of `DataGrid`, a WAI-ARIA grid over the table returned by
 * `useDataGrid`. It is controlled: the consumer passes prepared data and
 * handles events.
 */
export interface DataGridProps<TData extends RowData>
  extends CollectionViewStatusProps<DataGridRowSkeletonAnatomy>, CollectionViewEndReachedProps {
  /** Table instance from `useDataGrid` that the grid renders. */
  table: DataGridTable<TData>
  /**
   * Renders `DataGridPagination` in the footer. Defaults to true when the
   * table paginates (`enablePagination`); `footer` replaces it.
   */
  showPagination?: boolean
  /**
   * Id of the one column that absorbs spare width, ignoring `meta.grow`.
   * `false` keeps every declared width. Without it the columns with
   * `meta.grow` share the spare width and the others keep their size.
   */
  fillColumn?: string | false
  /** Content that replaces the default pagination footer. */
  footer?: ReactNode
  /**
   * Row height. Defaults to the table density (`useDataGrid`), then `medium`.
   */
  density?: CollectionDensity
  /** Maximum height of the scrolling viewport. A number is read as pixels. */
  maxHeight?: number | string
  /**
   * Returns the group of a row. A group row opens at each run of equal
   * consecutive values; `null` does not close a run. Disables virtualization
   * and row reorder.
   */
  getRowGroup?: (row: TData) => string | null
  /**
   * Controlled list of collapsed group ids. Pair with
   * `onCollapsedGroupIdsChange`.
   */
  collapsedGroupIds?: readonly string[]
  /**
   * Initial list of collapsed group ids when `collapsedGroupIds` is not
   * passed.
   */
  defaultCollapsedGroupIds?: readonly string[]
  /** Called with the new list of collapsed group ids after a group toggles. */
  onCollapsedGroupIdsChange?: (groupIds: readonly string[]) => void
  /**
   * Renders one cell per visible column inside the group row, for subtotals
   * under their columns. The label and count go in the first navigable column.
   */
  renderGroupCell?: (context: DataGridGroupCellContext<TData>) => ReactNode
  /**
   * Accessible name of the group chevron. Defaults to `Expandir {group}` or
   * `Recolher {group}`.
   */
  getGroupToggleLabel?: (group: string, collapsed: boolean) => string
  /**
   * Texts of the column header menu and its trigger. Each one defaults to its
   * pt-BR text.
   */
  columnMenuLabels?: DataGridColumnMenuLabels
  /**
   * Called once per drop with the move when a row is dragged by a
   * `createRowDragColumn` handle. The consumer reorders `data`; the grid never
   * does.
   */
  onRowMove?: (move: DataGridRowMove) => void
  /**
   * Spoken texts of the row drag. Pass a stable or memoized object. Without it
   * the drag library speaks its English defaults.
   */
  rowDragAnnouncements?: DataGridRowDragAnnouncements
  /**
   * Marks extra rows as selected, and makes rows emit `aria-selected` even
   * without `enableRowSelection`.
   */
  getRowSelected?: (row: TData) => boolean
  /** Renders a trailing add row; called when it is activated. */
  onRecordAdd?: () => void | Promise<void>
  /** Label of the add row. Defaults to `Adicionar linha`. */
  addLabel?: string
  /**
   * Mounts only the visible rows. Ignored with `getRowGroup`, while `loading`
   * or with no rows.
   */
  virtualize?: boolean
  /**
   * Extra rows mounted beyond the viewport when `virtualize` is on. Defaults
   * to 8.
   */
  overscan?: number
  /** Class on the grid wrapper. */
  className?: string
  /**
   * Node, or render function receiving the selected rows and `clearSelection`,
   * shown in an action bar while rows are selected.
   */
  selectionActions?: DataGridSelectionActionsProp<TData>
  /** Accessible name of the grid. */
  'aria-label'?: string
}

const NO_GROUPS: readonly string[] = []

/**
 * A WAI-ARIA grid (`treegrid` with `enableExpanding`) over the table from
 * `useDataGrid`, with roving focus, cell and row selection, resize, pinning,
 * group rows, drag-scroll and optional virtualization.
 */
export function DataGrid<TData extends RowData>({
  table,
  showPagination,
  fillColumn,
  footer,
  density: densityProp,
  loading = false,
  loadingAnatomy,
  loadingCount: loadingCountProp,
  loadingLabel = viewStatusLabels.loadingRow,
  loadingMore = false,
  loadingMoreRowCount = 3,
  onEndReached,
  endReachedThreshold = DEFAULT_END_REACHED_THRESHOLD,
  emptyMessage = viewStatusLabels.empty,
  maxHeight,
  getRowGroup,
  collapsedGroupIds: controlledCollapsedGroupIds,
  defaultCollapsedGroupIds = NO_GROUPS,
  onCollapsedGroupIdsChange,
  renderGroupCell,
  getGroupToggleLabel,
  columnMenuLabels,
  onRowMove,
  rowDragAnnouncements,
  getRowSelected,
  onRecordAdd,
  addLabel = 'Adicionar linha',
  virtualize = false,
  overscan = 8,
  className,
  selectionActions,
  'aria-label': ariaLabel,
}: DataGridProps<TData>) {
  const gridRef = useRef<HTMLDivElement>(null)
  const scrollAreaRef = useRef<HTMLDivElement>(null)
  const showsPagination = showPagination ?? !table.options.manualPagination
  const footerContent = footer ?? (showsPagination ? <DataGridPagination loading={loading} table={table} /> : null)
  const density = resolveDensity(table, densityProp)
  const leafColumns = table.getVisibleLeafColumns()
  const columnSizing = resolveColumnSizing(leafColumns, fillColumn, Object.keys(table.store.state.columnSizing))
  const columnIndexById = useMemo(() => indexColumns(leafColumns), [leafColumns])
  const columnLayouts = useColumnLayouts(leafColumns, columnSizing)
  const firstNavigableColumn = findFirstNavigableColumnIndex(leafColumns)

  const { collapsedGroupIds, setGroupCollapsed } = useCollapsedGroups({
    controlled: controlledCollapsedGroupIds,
    defaultValue: defaultCollapsedGroupIds,
    onChange: onCollapsedGroupIdsChange,
  })
  const onToggleGroup = useLatestCallback(setGroupCollapsed)
  const model = useDataGridRows({
    collapsedGroupIds,
    getRowGroup,
    table,
    withGroupRows: Boolean(renderGroupCell),
  })
  const { rows } = model

  const cellSelection = useDataGridCellSelection({
    availableColumnIds: columnIndexById,
    coreRowsById: table.getCoreRowModel().rowsById,
    availableRowIds: model.positions,
    firstColumnId: leafColumns[firstNavigableColumn]?.id,
    firstRowId: rows[0]?.id,
    visibleRowIds: model.rowIndexById,
  })
  const { focusCell, registry } = useDataGridFocus({
    focusedColumnId: cellSelection.focusedColumnId,
    focusedRowId: cellSelection.focusedRowId,
    hasInteracted: cellSelection.hasInteracted,
  })

  const shouldVirtualize = virtualize && !getRowGroup && !loading && rows.length > 0
  const virtualizer = useDataGridVirtualizer({
    density,
    enabled: shouldVirtualize,
    gridRef,
    hasBottomBar: Boolean(onRecordAdd || footerContent),
    maxHeight,
    overscan,
    rows,
    table,
  })
  const sorting = table.options.state?.sorting ?? table.atoms.sorting.get()
  const reorderActive = isRowReorderActive({
    enabled: Boolean(onRowMove),
    grouped: Boolean(getRowGroup),
    loading: loading,
    sorted: sorting.length > 0,
    virtualized: shouldVirtualize,
  })
  const expandable = Boolean(table.options.enableExpanding)
  const loadingMoreCount = loadingMore && !loading && model.pageRows.length > 0 ? loadingMoreRowCount : 0
  useDataGridEndReached({
    density,
    enabled: Boolean(onEndReached) && !loading,
    gridRef,
    hasBottomBar: Boolean(onRecordAdd || footerContent),
    loadingMore: loadingMoreCount > 0,
    onEndReached,
    rowCount: table.options.data.length,
    threshold: endReachedThreshold,
  })
  const interactions = useDataGridCellEvents({
    columnIndexById,
    columns: leafColumns,
    firstNavigableColumn,
    focusCell,
    registry,
    rowIndexById: model.rowIndexById,
    rows,
    scrollRowIntoView: shouldVirtualize ? virtualizer.scrollRowIntoView : undefined,
    selectCell: cellSelection.selectCell,
    selection: cellSelection.selection,
  })
  const dragScroll = useDataGridDragScroll()

  const rowSelectable = Boolean(getRowSelected) || Boolean(table.options.enableRowSelection)
  const meta = table.options.meta
  const enableRowSelection = table.options.enableRowSelection
  const rowContext = useMemo(
    () => ({
      columnLayouts,
      columns: leafColumns,
      density,
      enableRowSelection,
      interactions,
      labelColumnId: leafColumns[firstNavigableColumn]?.id,
      meta,
      rowReorder: reorderActive,
      rowSelectable,
    }),
    [
      columnLayouts,
      density,
      enableRowSelection,
      firstNavigableColumn,
      interactions,
      leafColumns,
      meta,
      reorderActive,
      rowSelectable,
    ],
  )

  const loadingCount = useLoadingRowCount({
    explicit: loadingCountProp,
    fallback: DEFAULT_LOADING_ROW_COUNT,
    pageSize: selfPaginatedPageSize(table),
    rowCount: model.pageRows.length,
  })

  const bodyRowCount = loading
    ? loadingCount
    : model.collectionRowCount === 0
      ? 1
      : model.collectionRowCount + model.groupRowCount
  useScrollbarInsets(
    scrollAreaRef,
    '[data-slot="data-grid-header"]',
    footerContent ? '[data-slot="data-grid-footer"]' : '[data-slot="data-grid-add-row-group"]',
    Boolean(footerContent || onRecordAdd),
  )
  const ariaRowCount =
    model.headerRowCount + bodyRowCount + loadingMoreCount + (onRecordAdd ? 1 : 0) + (footerContent ? 1 : 0)
  const totalSize = gridMinWidthOf(leafColumns, columnSizing)

  return (
    <DataGridFrame
      data-slot="data-grid"
      fill={Boolean(columnSizing.fillColumnId) || columnSizing.growColumnIds.size > 0}
      overlay={<DataGridSelectionActions selectionActions={selectionActions} table={table} />}
      ref={scrollAreaRef}
      rootProps={{ className }}
      verticalScrollbarProps={{ style: scrollbarInsetStyle }}
      viewportProps={{
        'aria-busy': loading || loadingMoreCount > 0 || undefined,
        'aria-colcount': leafColumns.length,
        'aria-label': ariaLabel,
        'aria-multiselectable': true,
        'aria-rowcount': ariaRowCount,
        className:
          'cursor-grab select-none outline-none transition-shadows focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background data-[drag-scroll=dragging]:cursor-grabbing data-has-overflow-x:overscroll-x-contain data-has-overflow-y:overscroll-y-contain',
        'data-density': density,
        'data-drag-scroll': dragScroll.isDragScrolling ? 'dragging' : undefined,
        onClickCapture: dragScroll.onClickCapture,
        onLostPointerCapture: dragScroll.onLostPointerCapture,
        onPointerCancel: dragScroll.onPointerCancel,
        onPointerDownCapture: dragScroll.onPointerDownCapture,
        onPointerMove: dragScroll.onPointerMove,
        onPointerUp: dragScroll.onPointerUp,
        ref: gridRef,
        role: expandable ? 'treegrid' : 'grid',
        style: { maxHeight },
        tabIndex: rows.length > 0 && !loading ? -1 : 0,
      }}
    >
      <DataGridHeaderRows
        columnLayouts={columnLayouts}
        expandInsetColumnId={expandable ? leafColumns[firstNavigableColumn]?.id : undefined}
        sizing={columnSizing}
        renderHeader={(header) => <DataGridColumnHeader columnMenuLabels={columnMenuLabels} header={header} />}
        table={table}
      />
      <DataGridRowContext value={rowContext}>
        <DataGridRowReorder
          active={reorderActive}
          announcements={rowDragAnnouncements}
          indexByRowId={model.rowIndexById}
          onRowMove={onRowMove}
          paginationRowOffset={model.paginationRowOffset}
          positions={model.positions}
          rows={rows}
        >
          <DataGridBody
            columnLayouts={columnLayouts}
            columns={leafColumns}
            density={density}
            emptyMessage={emptyMessage}
            entries={model.entries}
            expandable={expandable}
            focusedColumnId={cellSelection.focusedColumnId}
            focusedRowId={cellSelection.focusedRowId}
            getRowSelected={getRowSelected}
            hasInteracted={cellSelection.hasInteracted}
            headerRowCount={model.headerRowCount}
            loading={loading}
            labelColumnId={leafColumns[firstNavigableColumn]?.id}
            loadingMoreRowCount={loadingMoreCount}
            loadingMoreRowIndexOffset={bodyRowCount}
            {...(loadingAnatomy ? { loadingAnatomy } : {})}
            loadingCount={loadingCount}
            loadingLabel={loadingLabel}
            minWidth={totalSize}
            onToggleGroup={onToggleGroup}
            pageRowCount={model.pageRows.length}
            renderGroupCell={renderGroupCell}
            getGroupToggleLabel={getGroupToggleLabel}
            selection={cellSelection.selection}
            totalSize={virtualizer.totalSize + loadingMoreCount * ROW_HEIGHT[density]}
            virtualItems={virtualizer.virtualItems}
            virtualized={shouldVirtualize}
          />
        </DataGridRowReorder>
      </DataGridRowContext>
      {onRecordAdd ? (
        <DataGridAddRow
          ariaRowIndex={model.headerRowCount + bodyRowCount + loadingMoreCount + 1}
          label={addLabel}
          minWidth={totalSize}
          onAdd={onRecordAdd}
        />
      ) : null}
      {footerContent ? (
        <DataGridFooter ariaRowIndex={ariaRowCount} columnCount={leafColumns.length}>
          {footerContent}
        </DataGridFooter>
      ) : null}
    </DataGridFrame>
  )
}
