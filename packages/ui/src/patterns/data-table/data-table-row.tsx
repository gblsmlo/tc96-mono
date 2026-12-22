'use client'

import { flexRender, type Row, type RowData } from '@tanstack/react-table'
import { TableCell, TableRow } from '@tc96/ui/table'
import { cn } from '@tc96/ui/lib/cn'
import { memo } from 'react'
import { interactiveDescendants } from '../layout-shared/lib/interactive-descendants'
import { columnAlignClass } from './data-table-align'
import { GROUP_LABEL_INSET_CLASS } from './data-table-col-group'
import type { DataTableFeatures, DataTableTable } from './data-table-features'

export interface DataTableRowProps<TData extends RowData> {
  canSelect: boolean
  expanded: boolean
  meta: DataTableTable<TData>['options']['meta']
  insetColumnId?: string
  onRowOpen?: (row: Row<DataTableFeatures, TData>) => void
  openLabel?: string
  reorderable: boolean
  row: Row<DataTableFeatures, TData>
  selected: boolean
  visibleColumns: ReturnType<DataTableTable<TData>['getVisibleLeafColumns']>
}

function DataTableRowView<TData extends RowData>({
  insetColumnId,
  onRowOpen,
  openLabel,
  reorderable,
  row,
  selected,
}: DataTableRowProps<TData>) {
  return (
    <TableRow
      className={
        onRowOpen || reorderable
          ? cn(onRowOpen && 'isolate', reorderable && 'data-dnd-dragging:bg-background')
          : undefined
      }
      data-interactive={onRowOpen ? '' : undefined}
      data-state={selected ? 'selected' : undefined}
    >
      {row.getVisibleCells().map((cell, position) => (
        <TableCell
          className={
            cn(
              onRowOpen && ['pointer-events-none', interactiveDescendants],
              columnAlignClass(cell.column),
              cell.column.id === insetColumnId && GROUP_LABEL_INSET_CLASS,
            ) || undefined
          }
          key={cell.id}
        >
          {onRowOpen && position === 0 ? (
            <button
              aria-label={openLabel}
              className="absolute inset-0 -z-10 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
              data-slot="data-table-row-trigger"
              onClick={() => onRowOpen(row)}
              type="button"
            />
          ) : null}
          {flexRender(cell.column.columnDef.cell, cell.getContext())}
        </TableCell>
      ))}
    </TableRow>
  )
}

export const DataTableRow = memo(DataTableRowView) as typeof DataTableRowView
