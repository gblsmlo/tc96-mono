'use client'

import type { CellContext, RowData } from '@tanstack/react-table'
import { EditableInputCell } from '../layout-shared/components/editable-input-cell'
import { toStringValue } from '../layout-shared/lib/format-value'
import type { DataTableColumnMeta } from './data-table-aggregation'
import type { DataTableFeatures } from './data-table-features'
import type { DataTableTableMeta } from './data-table-types'

const ALIGN_CLASS = {
  center: 'text-center',
  end: 'text-end',
  start: 'text-start',
} as const

interface DataTableCellProps<TData extends RowData> {
  /** Cell context the column's `cell` render receives. */
  context: CellContext<DataTableFeatures, TData, unknown>
}

/** Default cell of a table with `onCellValueChange`. Renders an editable input for columns with `meta.editable`, plain text otherwise; render it inside a custom `cell` to keep that column editable. */
export function DataTableCell<TData extends RowData>({ context }: DataTableCellProps<TData>) {
  const { column, getValue, row, table } = context
  const meta = (column.columnDef.meta ?? {}) as DataTableColumnMeta<TData>
  const onValueChange = (table.options.meta as DataTableTableMeta | undefined)?.onDataTableCellValueChange
  const value = toStringValue(getValue())

  if (!(meta.editable && onValueChange)) return value || null

  return (
    <EditableInputCell
      alignClassName={ALIGN_CLASS[meta.align ?? 'start']}
      cellSelector='[data-slot="table-cell"]'
      columnId={column.id}
      meta={meta}
      numeric={meta.variant === 'number'}
      onValueChange={onValueChange}
      row={row}
      slot="data-table-input-cell"
      triggerAttribute="data-table-input-trigger"
      value={value}
    />
  )
}
