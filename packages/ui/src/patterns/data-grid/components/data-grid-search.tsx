'use client'

import type { RowData } from '@tanstack/react-table'
import { Input } from '@tc96/ui/input'
import { cn } from '@tc96/ui/lib/cn'
import type React from 'react'

/** Structural table `DataGridSearch` reads and writes. */
export interface DataGridSearchTable {
  /** Store holding the global filter. */
  readonly store: { readonly state: { globalFilter?: unknown } }
  /** Sets the search text as the global filter. */
  setGlobalFilter: (value: string) => void
  /** Moves to a zero-based page; the search returns to page 0. */
  setPageIndex: (pageIndex: number) => void
}

/** Props of `DataGridSearch`; other props go to the `Input`. */
export interface DataGridSearchProps<_TData extends RowData = RowData> extends Omit<
  React.ComponentProps<typeof Input>,
  'onChange' | 'value' | 'type'
> {
  /** Table whose global filter the input controls. */
  table: DataGridSearchTable
}

/**
 * Search input bound to the global filter. It filters on every keystroke and
 * returns to page one.
 */
export function DataGridSearch<TData extends RowData>({
  'aria-label': ariaLabel,
  className,
  placeholder = 'Buscar…',
  table,
  ...props
}: DataGridSearchProps<TData>): React.ReactElement {
  const accessibleName = ariaLabel ?? placeholder

  return (
    <Input
      aria-label={accessibleName}
      className={cn('max-w-64', className)}
      data-slot="data-grid-search"
      onChange={(event) => {
        table.setGlobalFilter(event.target.value)
        table.setPageIndex(0)
      }}
      placeholder={placeholder}
      type="search"
      value={(table.store.state.globalFilter as string) ?? ''}
      {...props}
    />
  )
}
