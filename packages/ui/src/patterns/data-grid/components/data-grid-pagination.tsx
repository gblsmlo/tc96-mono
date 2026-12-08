'use client'

import type { PaginationState } from '@tanstack/react-table'
import type React from 'react'
import {
  CollectionPagination,
  type CollectionPaginationProps,
} from '../../collection-pagination/components/collection-pagination'

/** Structural table `DataGridPagination` reads. */
export interface PaginatedTable {
  /** Store holding the pagination state. */
  readonly store: { readonly state: { pagination: PaginationState } }
  /** Total number of pages. */
  getPageCount: () => number
  /** Total number of rows across pages. */
  getRowCount: () => number
  /** Moves to a zero-based page. */
  setPageIndex: (pageIndex: number) => void
  /** Enables the page size selector when present. */
  setPageSize?: (pageSize: number) => void
}

/** Props of `DataGridPagination`; other props go to the root `div`. */
export interface DataGridPaginationProps extends Omit<React.ComponentProps<'div'>, 'children'> {
  /** Accessible names of the page buttons. */
  buttonLabels?: CollectionPaginationProps['buttonLabels']
  /** Formats the visible range text. */
  formatRange?: CollectionPaginationProps['formatRange']
  /** Accessible name of the pagination. Defaults to `Paginação da tabela`. */
  label?: string
  /**
   * Label of the page size selector. The selector shows only with this,
   * `pageSizeOptions` and a table that has `setPageSize`.
   */
  pageSizeLabel?: string
  /** Page sizes offered by the selector. */
  pageSizeOptions?: readonly number[]
  /** Table whose pagination state and row count are shown. */
  table: PaginatedTable
}

/**
 * Page navigation and range summary for a paginated table. A page size change
 * returns to page one.
 */
export function DataGridPagination({
  buttonLabels,
  formatRange,
  label = 'Paginação da tabela',
  pageSizeLabel,
  pageSizeOptions,
  table,
  ...props
}: DataGridPaginationProps): React.ReactElement {
  const { pageIndex, pageSize } = table.store.state.pagination

  return (
    <CollectionPagination
      data-slot="data-grid-pagination"
      buttonLabels={buttonLabels}
      formatRange={formatRange}
      label={label}
      onPageChange={(page) => table.setPageIndex(page - 1)}
      onPageSizeChange={
        table.setPageSize
          ? (size) => {
              table.setPageSize?.(size)
              table.setPageIndex(0)
            }
          : undefined
      }
      page={pageIndex + 1}
      pageCount={table.getPageCount()}
      pageSize={pageSize}
      pageSizeLabel={pageSizeLabel}
      pageSizeOptions={pageSizeOptions}
      total={table.getRowCount()}
      {...props}
    />
  )
}
