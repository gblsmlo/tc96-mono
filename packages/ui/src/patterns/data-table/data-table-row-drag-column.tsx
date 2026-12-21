'use client'

import type { RowData } from '@tanstack/react-table'
import { RowDragHandle } from '../layout-shared/components/row-drag-handle'
import type { DataTableColumnDef } from './data-table-features'

const ROW_DRAG_TYPE = 'data-table-row'

/** Options of `createDataTableRowDragColumn`. */
export interface CreateDataTableRowDragColumnOptions<TData extends RowData> {
  /** Accessible name of a row's drag handle. */
  getHandleLabel: (row: TData) => string
  /** Screen-reader-only header text. Without it the header is empty. */
  headerLabel?: string
  /** Column width in pixels. Defaults to 40. */
  size?: number
}

/** Column `drag` with a drag handle per row, for `onRowMove`. Not sortable, hideable, pinnable or resizable. */
export function createDataTableRowDragColumn<TData extends RowData>({
  getHandleLabel,
  headerLabel,
  size = 40,
}: CreateDataTableRowDragColumnOptions<TData>): DataTableColumnDef<TData> {
  return {
    id: 'drag',
    size,
    enableSorting: false,
    enableHiding: false,
    enablePinning: false,
    enableResizing: false,
    meta: { skeleton: 'none' },
    header: () => (headerLabel ? <span className="sr-only">{headerLabel}</span> : null),
    cell: ({ row }) => (
      <RowDragHandle
        dragType={ROW_DRAG_TYPE}
        label={getHandleLabel(row.original)}
        rowId={row.id}
        rowSelector="tr"
        slot="data-table-row-drag-handle"
      />
    ),
  }
}
