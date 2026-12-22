import type { RowData } from '@tanstack/react-table'
import { useState } from 'react'
import { buildColumnLayouts, type ColumnSizing } from '../lib/column-layout'
import type { DataGridColumn } from '../lib/data-grid-features'

export function useColumnLayouts<TData extends RowData>(
  columns: readonly DataGridColumn<TData>[],
  sizing: ColumnSizing,
) {
  const [layouts, setLayouts] = useState(() => buildColumnLayouts(columns, sizing))
  const next = buildColumnLayouts(columns, sizing, layouts)
  if (next !== layouts) setLayouts(next)
  return next
}
