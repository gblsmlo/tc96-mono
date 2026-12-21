'use client'

import type { Row, RowData } from '@tanstack/react-table'
import { TableBody } from '@tc96/ui/table'
import { type ReactNode, useMemo } from 'react'
import { RowReorderProvider } from '../layout-shared/components/row-reorder-provider'
import { useLatestCallback } from '../layout-shared/hooks/use-latest-callback'
import { collectGroupRows, countGroupRows, splitGroupSections } from '../layout-shared/lib/group-runs'
import { NON_LABEL_COLUMN_IDS } from './data-table-col-group'
import type { DataTableFeatures, DataTableTable } from './data-table-features'
import { type DataTableGroupCellContext, DataTableGroupRow } from './data-table-group-row'
import { DataTableRow } from './data-table-row'
import type { DataTableRowDragAnnouncements, DataTableRowMove } from './data-table-types'

type TableRowOf<TData extends RowData> = Row<DataTableFeatures, TData>

export interface DataTableBodyProps<TData extends RowData> {
  collapsedGroupIds: readonly string[]
  getGroupIcon?: (group: string) => ReactNode
  getGroupLabel?: (group: string) => string
  getGroupToggleLabel?: (group: string, collapsed: boolean) => string
  getRowGroup?: (row: TData) => string | null
  getRowSticky?: (row: TData) => boolean
  insetColumnId?: string
  getRowCanOpen?: (row: TableRowOf<TData>) => boolean
  getRowOpenLabel?: (row: TableRowOf<TData>) => string
  loadingMore: ReactNode
  meta: DataTableTable<TData>['options']['meta']
  onRowOpen?: (row: TableRowOf<TData>) => void
  onRowMove?: (move: DataTableRowMove) => void
  onToggleGroup: (group: string, collapsed: boolean) => void
  renderGroupCell?: (context: DataTableGroupCellContext<TData>) => ReactNode
  reorderActive: boolean
  rowDragAnnouncements?: DataTableRowDragAnnouncements
  rows: readonly TableRowOf<TData>[]
  table: DataTableTable<TData>
  visibleColumns: ReturnType<DataTableTable<TData>['getVisibleLeafColumns']>
}

const defaultRowOpenLabel = 'Abrir registro'
const STICKY_BODY_CLASS = 'sticky top-(--scrollbar-inset-start) z-[9] bg-background [&_tr:last-child]:border-b'

function splitStickyRows<TData extends RowData>(
  rows: readonly TableRowOf<TData>[],
  getRowSticky: ((row: TData) => boolean) | undefined,
) {
  if (!getRowSticky) return { rows, stickyRows: [] }
  const stickyRows: TableRowOf<TData>[] = []
  const rest: TableRowOf<TData>[] = []
  for (const row of rows) (getRowSticky(row.original) ? stickyRows : rest).push(row)
  return { rows: rest, stickyRows }
}
const NO_ROW_GROUPS: ReadonlyMap<string, string | null> = new Map()

export function DataTableBody<TData extends RowData>({
  collapsedGroupIds,
  getGroupIcon,
  getGroupLabel,
  getGroupToggleLabel,
  getRowCanOpen,
  getRowGroup,
  getRowOpenLabel,
  getRowSticky,
  insetColumnId,
  loadingMore,
  meta,
  onRowOpen,
  onRowMove,
  onToggleGroup,
  renderGroupCell,
  reorderActive,
  rowDragAnnouncements,
  rows: allRows,
  table,
  visibleColumns,
}: DataTableBodyProps<TData>) {
  const { rows, stickyRows } = useMemo(() => splitStickyRows(allRows, getRowSticky), [allRows, getRowSticky])
  const groupByRowId = useMemo(
    () =>
      getRowGroup
        ? new Map<string, string | null>(rows.map((row) => [row.id, getRowGroup(row.original)]))
        : NO_ROW_GROUPS,
    [getRowGroup, rows],
  )
  const indexByRowId = useMemo(() => new Map<string, number>(rows.map((row, index) => [row.id, index])), [rows])
  const rowIds = useMemo(() => rows.map((row) => row.id), [rows])
  const getCollectionIndexes = useLatestCallback((): number[] => {
    const positions = new Map<string, number>(
      table.getPrePaginatedRowModel().rows.map((row, position) => [row.id, position]),
    )
    return rows.map((row, index) => positions.get(row.id) ?? index)
  })

  const renderRow = (row: TableRowOf<TData>) => {
    const opens = onRowOpen && (getRowCanOpen?.(row) ?? true)
    return (
      <DataTableRow
        canSelect={row.getCanSelect()}
        expanded={row.getIsExpanded()}
        key={row.id}
        meta={meta}
        onRowOpen={opens ? onRowOpen : undefined}
        openLabel={opens ? (getRowOpenLabel?.(row) ?? defaultRowOpenLabel) : undefined}
        insetColumnId={insetColumnId}
        reorderable={reorderActive}
        row={row}
        selected={row.getIsSelected()}
        visibleColumns={visibleColumns}
      />
    )
  }

  const stickyBody =
    stickyRows.length > 0 ? (
      <TableBody className={STICKY_BODY_CLASS} data-slot="data-table-sticky-rows">
        {stickyRows.map(renderRow)}
      </TableBody>
    ) : null

  if (!getRowGroup) {
    return (
      <RowReorderProvider
        active={reorderActive}
        announcements={rowDragAnnouncements}
        getCollectionIndexes={getCollectionIndexes}
        indexByRowId={indexByRowId}
        onRowMove={onRowMove}
        rowIds={rowIds}
      >
        {stickyBody}
        <TableBody>
          {rows.map(renderRow)}
          {loadingMore}
        </TableBody>
      </RowReorderProvider>
    )
  }

  const collapsed = new Set(collapsedGroupIds)
  const counts = countGroupRows(rows, groupByRowId)
  const rowsByGroup = renderGroupCell ? collectGroupRows(rows, groupByRowId) : undefined
  const labelColumnId = visibleColumns.find((column) => !NON_LABEL_COLUMN_IDS.includes(column.id))?.id
  const sections = splitGroupSections(rows, groupByRowId)

  const sectionBodies = sections.map((section, index) => {
    const { group } = section
    const isCollapsed = group !== null && collapsed.has(group)
    const isLast = index === sections.length - 1
    return (
      <TableBody key={`${group ?? ''}:${section.rows[0]?.id ?? index}`}>
        {group === null ? null : (
          <DataTableGroupRow
            collapsed={isCollapsed}
            columns={visibleColumns}
            count={counts.get(group) ?? 0}
            getGroupToggleLabel={getGroupToggleLabel}
            group={group}
            icon={getGroupIcon?.(group)}
            label={getGroupLabel?.(group) ?? group}
            labelColumnId={labelColumnId}
            onToggle={onToggleGroup}
            renderGroupCell={renderGroupCell}
            rows={rowsByGroup?.get(group) ?? section.rows}
          />
        )}
        {isCollapsed ? null : section.rows.map(renderRow)}
        {isLast ? loadingMore : null}
      </TableBody>
    )
  })
  return (
    <>
      {stickyBody}
      {sectionBodies}
    </>
  )
}
