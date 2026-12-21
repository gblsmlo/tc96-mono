'use client'

import {
  CaretDoubleLeftIcon,
  CaretDoubleRightIcon,
  CaretLeftIcon,
  CaretRightIcon,
  type Icon,
} from '@phosphor-icons/react'
import type { PaginationState } from '@tanstack/react-table'
import { Button } from '@tc96/ui/button'
import { Pagination, PaginationContent, PaginationItem } from '@tc96/ui/pagination'
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from '@tc96/ui/select'
import { cn } from '@tc96/ui/lib/cn'
import type React from 'react'
import { useId } from 'react'
import { clampPage, pageRange } from '../../layout-shared/lib/page-range'

export interface DataGridPaginationButtonLabels {
  readonly first: string
  readonly last: string
  readonly next: string
  readonly previous: string
}

const defaultButtonLabels: DataGridPaginationButtonLabels = {
  first: 'Primeira página',
  last: 'Última página',
  next: 'Próxima página',
  previous: 'Página anterior',
}

const defaultFormatRange = (first: number, last: number, total: number) =>
  total === 0 ? '0 de 0' : `${first}–${last} de ${total}`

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
  /** Accessible names of the page buttons; each one missing keeps its pt-BR default. */
  buttonLabels?: Partial<DataGridPaginationButtonLabels>
  /** Formats the visible range text; receives `0, 0, 0` for an empty table. Defaults to `first–last de total`. */
  formatRange?: (first: number, last: number, total: number) => string
  /** Accessible name of the pagination. Defaults to `Paginação da tabela`. */
  label?: string
  /** Disables every button and the size selector and sets `aria-busy`, keeping the bar mounted while a page loads. */
  loading?: boolean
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
  buttonLabels: buttonLabelsProp,
  className,
  formatRange = defaultFormatRange,
  label = 'Paginação da tabela',
  loading = false,
  pageSizeLabel,
  pageSizeOptions,
  table,
  ...props
}: DataGridPaginationProps): React.ReactElement {
  const pageSizeLabelId = useId()
  const buttonLabels = { ...defaultButtonLabels, ...buttonLabelsProp }
  const { pageIndex, pageSize } = table.store.state.pagination
  const { lastPage, page } = clampPage(pageIndex + 1, table.getPageCount())
  const range = pageRange(page, pageSize, table.getRowCount())
  const setPageSize = table.setPageSize
  const showsPageSize = Boolean(pageSizeOptions?.length && setPageSize && pageSizeLabel)
  const step = (label: string, StepIcon: Icon, target: number, ends: boolean) => (
    <PaginationItem>
      <Button
        aria-label={label}
        disabled={loading || ends}
        onClick={() => table.setPageIndex(target - 1)}
        size="icon-sm"
        variant="ghost"
      >
        <StepIcon aria-hidden="true" />
      </Button>
    </PaginationItem>
  )
  const summary = (
    <p aria-live="polite" className="whitespace-nowrap px-2 text-muted-foreground text-sm tabular-nums">
      {formatRange(range.first, range.last, range.total)}
    </p>
  )
  const pager = (
    <Pagination aria-label={label} className="mx-0 ml-auto w-auto justify-end">
      <PaginationContent>
        {step(buttonLabels.first, CaretDoubleLeftIcon, 1, page <= 1)}
        {step(buttonLabels.previous, CaretLeftIcon, page - 1, page <= 1)}
        <PaginationItem>
          <span
            aria-current="page"
            className="whitespace-nowrap px-2 text-muted-foreground text-sm tabular-nums"
            data-slot="data-grid-pagination-page"
          >
            {page} / {lastPage}
          </span>
        </PaginationItem>
        {step(buttonLabels.next, CaretRightIcon, page + 1, page >= lastPage)}
        {step(buttonLabels.last, CaretDoubleRightIcon, lastPage, page >= lastPage)}
      </PaginationContent>
    </Pagination>
  )

  return (
    <div
      aria-busy={loading || undefined}
      className={cn('flex flex-wrap items-center justify-between gap-2 py-2', className)}
      data-slot="data-grid-pagination"
      {...props}
    >
      {showsPageSize && pageSizeOptions && setPageSize ? (
        <>
          <div className="flex shrink-0 items-center gap-2 px-2" data-slot="data-grid-pagination-page-size">
            <span className="whitespace-nowrap text-muted-foreground text-sm" id={pageSizeLabelId}>
              {pageSizeLabel}
            </span>
            <Select
              disabled={loading}
              items={pageSizeOptions.map((size) => ({
                label: String(size),
                value: size,
              }))}
              onValueChange={(size) => {
                if (size === null) return
                setPageSize(size)
                table.setPageIndex(0)
              }}
              value={pageSize}
            >
              <SelectTrigger aria-labelledby={pageSizeLabelId} className="min-w-0" size="sm">
                <SelectValue />
              </SelectTrigger>
              <SelectPopup listProps={{ 'aria-labelledby': pageSizeLabelId }}>
                {pageSizeOptions.map((size) => (
                  <SelectItem key={size} value={size}>
                    {size}
                  </SelectItem>
                ))}
              </SelectPopup>
            </Select>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {summary}
            {pager}
          </div>
        </>
      ) : (
        <>
          {summary}
          {pager}
        </>
      )}
    </div>
  )
}
