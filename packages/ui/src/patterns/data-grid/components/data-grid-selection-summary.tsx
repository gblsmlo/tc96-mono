'use client'

import type { RowData } from '@tanstack/react-table'
import { cn } from '@tc96/ui/lib/cn'
import type React from 'react'
import type { DataGridTable } from '../lib/data-grid-features'

/** Props of `DataGridSelectionSummary`; other props go to the `span`. */
export interface DataGridSelectionSummaryProps<TData extends RowData> extends Omit<
  React.ComponentProps<'span'>,
  'children'
> {
  /** Table whose selected rows are counted. */
  table: DataGridTable<TData>
}

/** Live-region count of selected rows, as `N selecionado(s)`. */
export function DataGridSelectionSummary<TData extends RowData>({
  className,
  table,
  ...props
}: DataGridSelectionSummaryProps<TData>): React.ReactElement {
  const count = table.getSelectedRowModel().rows.length
  return (
    <span
      aria-live="polite"
      className={cn('px-2 text-muted-foreground text-sm tabular-nums', className)}
      data-slot="data-grid-selection-summary"
      {...props}
    >
      {count} {count === 1 ? 'selecionado' : 'selecionados'}
    </span>
  )
}
