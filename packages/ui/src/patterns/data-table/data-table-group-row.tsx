'use client'

import { CaretDownIcon, CaretRightIcon } from '@phosphor-icons/react'
import type { Column, Row, RowData } from '@tanstack/react-table'
import { Badge } from '@tc96/ui/badge'
import { Button } from '@tc96/ui/button'
import { TableRow } from '@tc96/ui/table'
import { cn } from '@tc96/ui/lib/cn'
import { memo, type ReactNode } from 'react'
import type { DataTableColumnMeta } from './data-table-aggregation'
import type { DataTableFeatures } from './data-table-features'

/** Argument of `renderGroupCell`: the group and the column being rendered. Counts and rows cover the current page only. */
export interface DataTableGroupCellContext<TData extends RowData> {
  /** Whether the group is collapsed. */
  collapsed: boolean
  /** Column the cell belongs to. */
  column: Column<DataTableFeatures, TData, unknown>
  /** Number of rows of the group on the page. */
  count: number
  /** Group key from `getRowGroup`. */
  group: string
  /** Rows of the group on the page. */
  rows: readonly Row<DataTableFeatures, TData>[]
}

export interface DataTableGroupRowProps<TData extends RowData> {
  collapsed: boolean
  columns: readonly Column<DataTableFeatures, TData, unknown>[]
  count: number
  getGroupToggleLabel?: (group: string, collapsed: boolean) => string
  group: string
  icon?: ReactNode
  labelColumnId?: string
  onToggle: (group: string, collapsed: boolean) => void
  renderGroupCell?: (context: DataTableGroupCellContext<TData>) => ReactNode
  rows: readonly Row<DataTableFeatures, TData>[]
}

const defaultGroupToggleLabel = (group: string, collapsed: boolean) =>
  collapsed ? `Expandir ${group}` : `Recolher ${group}`

const groupCellClassName = 'h-10 whitespace-nowrap bg-muted/40 align-middle font-medium'

const ALIGN_CLASS = {
  center: 'text-center',
  end: 'text-end',
  start: 'text-start',
} as const

function DataTableGroupToggle({
  className,
  collapsed,
  getGroupToggleLabel = defaultGroupToggleLabel,
  group,
  onToggle,
}: Pick<DataTableGroupRowProps<RowData>, 'collapsed' | 'getGroupToggleLabel' | 'group' | 'onToggle'> & {
  className?: string
}) {
  return (
    <Button
      aria-expanded={!collapsed}
      aria-label={getGroupToggleLabel(group, collapsed)}
      className={className}
      data-slot="data-table-group-toggle"
      onClick={() => onToggle(group, !collapsed)}
      size="icon-sm"
      type="button"
      variant="ghost"
    >
      {collapsed ? <CaretRightIcon aria-hidden="true" /> : <CaretDownIcon aria-hidden="true" />}
    </Button>
  )
}

function DataTableGroupLabel({
  count,
  group,
  icon,
  toggle,
}: Pick<DataTableGroupRowProps<RowData>, 'count' | 'group' | 'icon'> & {
  toggle?: ReactNode
}) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      {toggle}
      {icon ? (
        <span
          className="flex size-4 shrink-0 items-center justify-center text-muted-foreground [&_svg]:size-4"
          data-slot="data-table-group-icon"
        >
          {icon}
        </span>
      ) : null}
      <span className="truncate" data-slot="data-table-group-label">
        {group}
      </span>
      <Badge className="tabular-nums" data-slot="data-table-group-count" variant="secondary">
        {count}
      </Badge>
    </div>
  )
}

function DataTableGroupRowView<TData extends RowData>({
  collapsed,
  columns,
  count,
  getGroupToggleLabel,
  group,
  icon,
  labelColumnId,
  onToggle,
  renderGroupCell,
  rows,
}: DataTableGroupRowProps<TData>) {
  const labelIndex = Math.max(
    columns.findIndex((column) => column.id === labelColumnId),
    0,
  )
  const toggleIndex = columns.slice(0, labelIndex).findIndex((column) => column.id === 'select')
  const toggleProps = { collapsed, getGroupToggleLabel, group, onToggle }
  const label = (
    <DataTableGroupLabel
      count={count}
      group={group}
      icon={icon}
      toggle={toggleIndex < 0 ? <DataTableGroupToggle className="-me-2 sm:-me-1" {...toggleProps} /> : undefined}
    />
  )
  const labelCellClassName = cn(groupCellClassName, 'text-start', toggleIndex < 0 ? 'ps-1 pe-2.5' : 'px-2.5')
  const leadingCells = columns.slice(0, labelIndex).map((column, index) => (
    <td
      className={cn(groupCellClassName, index === toggleIndex ? 'ps-1 pe-0' : 'px-2.5')}
      data-column-id={column.id}
      data-slot="data-table-group-cell"
      key={column.id}
    >
      {index === toggleIndex ? <DataTableGroupToggle className="-me-2" {...toggleProps} /> : null}
    </td>
  ))

  if (!renderGroupCell) {
    return (
      <TableRow data-collapsed={collapsed ? 'true' : undefined} data-slot="data-table-group-row">
        {leadingCells}
        <th className={labelCellClassName} colSpan={columns.length - labelIndex} scope="rowgroup">
          {label}
        </th>
      </TableRow>
    )
  }

  return (
    <TableRow data-collapsed={collapsed ? 'true' : undefined} data-slot="data-table-group-row">
      {leadingCells}
      {columns.slice(labelIndex).map((column, offset) => {
        if (offset === 0) {
          return (
            <th className={labelCellClassName} data-column-id={column.id} key={column.id} scope="rowgroup">
              {label}
            </th>
          )
        }
        const align = ALIGN_CLASS[(column.columnDef.meta as DataTableColumnMeta<TData> | undefined)?.align ?? 'start']
        return (
          <td
            className={cn(groupCellClassName, 'px-2.5', align)}
            data-column-id={column.id}
            data-slot="data-table-group-cell"
            key={column.id}
          >
            {renderGroupCell({ collapsed, column, count, group, rows })}
          </td>
        )
      })}
    </TableRow>
  )
}

export const DataTableGroupRow = memo(DataTableGroupRowView) as typeof DataTableGroupRowView
