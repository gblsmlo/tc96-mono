'use client'

import type { RowData } from '@tanstack/react-table'
import { RowDragHandle } from '../../layout-shared/components/row-drag-handle'
import type { DataGridColumnDef } from '../lib/data-grid-features'

const ROW_DRAG_TYPE = 'data-grid-row'
const ROW_SELECTOR = '[data-slot="data-grid-row"]'

/** Options of `createRowDragColumn`. */
export interface CreateRowDragColumnOptions<TData extends RowData> {
  /** Accessible name of a row drag handle, given the row data. */
  getHandleLabel: (row: TData) => string
  /** Visually hidden header text. The header is empty without it. */
  headerLabel?: string
  /** Column width in pixels. Defaults to 40. */
  size?: number
}

/**
 * Builds the `drag` column with a handle per row. The grid reports the move
 * through `onRowMove`; handles render disabled when reorder is inactive.
 */
export function createRowDragColumn<TData extends RowData>({
  getHandleLabel,
  headerLabel,
  size = 40,
}: CreateRowDragColumnOptions<TData>): DataGridColumnDef<TData> {
  return {
    id: 'drag',
    meta: { align: 'center', skeleton: 'none' },
    size,
    enableSorting: false,
    enableHiding: false,
    enablePinning: false,
    enableResizing: false,
    header: () => (headerLabel ? <span className="sr-only">{headerLabel}</span> : null),
    cell: ({ row }) => (
      <RowDragHandle
        dragType={ROW_DRAG_TYPE}
        label={getHandleLabel(row.original)}
        rowId={row.id}
        rowSelector={ROW_SELECTOR}
        slot="data-grid-row-drag-handle"
      />
    ),
  }
}
