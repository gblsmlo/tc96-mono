'use client'

import {
  CaretDoubleLeftIcon,
  CaretDoubleRightIcon,
  CaretLeftIcon,
  CaretRightIcon,
  type Icon,
} from '@phosphor-icons/react'
import { Button } from '@tc96/ui/button'
import { ptBRVocabularyLabels } from '@tc96/ui/lib/vocabulary'
import { Pagination, PaginationContent, PaginationItem } from '@tc96/ui/pagination'
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from '@tc96/ui/select'
import { cn } from '@tc96/ui/lib/cn'
import { type ReactNode, useId } from 'react'
import { clampPage, pageRange } from '../../layout-shared/lib/page-range'

export interface CollectionPaginationTexts {
  readonly firstPage: string
  readonly lastPage: string
  readonly nextPage: string
  readonly pageRange: string
  readonly pageSize: string
  readonly pagination: string
  readonly previousPage: string
}

export interface CollectionPaginationProps {
  /** Disables every control and marks the bar busy. */
  busy?: boolean
  className?: string
  /** Texts of the bar; omitted ones fall back to the pt-BR vocabulary. `pageRange` takes `{first}`, `{last}` and `{total}`. */
  texts?: Partial<CollectionPaginationTexts>
  /** Called with the page the person moves to. */
  onPageChange: (page: number) => void
  /** Called with the size the person picks; the selector renders only with it and `pageSizes`. */
  onPageSizeChange?: (pageSize: number) => void
  /** One-based current page. */
  page: number
  pageCount: number
  /** Sizes the selector offers. */
  pageSizes?: readonly number[]
  pageSize?: number
  /** Total records; the range text renders only with it and `pageSize`. */
  total?: number
}

const fill = (template: string, values: Readonly<Record<string, number>>): string =>
  template.replace(/\{(\w+)\}/g, (placeholder, name: string) =>
    Object.hasOwn(values, name) ? String(values[name]) : placeholder,
  )

/** The page bar of a collection: page size, record range and first, previous, next and last page. */
export function CollectionPagination({
  busy = false,
  className,
  onPageChange,
  onPageSizeChange,
  page,
  pageCount,
  pageSize,
  pageSizes,
  texts,
  total,
}: Readonly<CollectionPaginationProps>): ReactNode {
  const pageSizeLabelId = useId()
  const resolved: CollectionPaginationTexts = {
    ...ptBRVocabularyLabels.collection,
    ...texts,
  }
  const { lastPage, page: current } = clampPage(page, pageCount)
  const step = (label: string, StepIcon: Icon, target: number, ends: boolean) => (
    <PaginationItem>
      <Button
        aria-label={label}
        disabled={busy || ends}
        onClick={() => onPageChange(target)}
        size="icon-sm"
        variant="ghost"
      >
        <StepIcon aria-hidden="true" />
      </Button>
    </PaginationItem>
  )
  const summary =
    total !== undefined && pageSize !== undefined ? (
      <p aria-live="polite" className="whitespace-nowrap px-2 text-muted-foreground text-sm tabular-nums">
        {fill(resolved.pageRange, pageRange(current, pageSize, total))}
      </p>
    ) : null
  const pager = (
    <Pagination aria-label={resolved.pagination} className="mx-0 ml-auto w-auto justify-end">
      <PaginationContent>
        {step(resolved.firstPage, CaretDoubleLeftIcon, 1, current <= 1)}
        {step(resolved.previousPage, CaretLeftIcon, current - 1, current <= 1)}
        <PaginationItem>
          <span
            aria-current="page"
            className="whitespace-nowrap px-2 text-muted-foreground text-sm tabular-nums"
            data-slot="collection-pagination-page"
          >
            {`${current} / ${lastPage}`}
          </span>
        </PaginationItem>
        {step(resolved.nextPage, CaretRightIcon, current + 1, current >= lastPage)}
        {step(resolved.lastPage, CaretDoubleRightIcon, lastPage, current >= lastPage)}
      </PaginationContent>
    </Pagination>
  )

  return (
    <div
      aria-busy={busy || undefined}
      className={cn('flex flex-wrap items-center justify-between gap-2 py-2', className)}
      data-slot="collection-pagination"
    >
      {pageSizes?.length && onPageSizeChange ? (
        <>
          <div className="flex shrink-0 items-center gap-2 px-2" data-slot="collection-pagination-page-size">
            <span className="whitespace-nowrap text-muted-foreground text-sm" id={pageSizeLabelId}>
              {resolved.pageSize}
            </span>
            <Select
              disabled={busy}
              items={pageSizes.map((size) => ({
                label: String(size),
                value: size,
              }))}
              onValueChange={(size) => {
                if (size !== null) onPageSizeChange(size)
              }}
              value={pageSize ?? null}
            >
              <SelectTrigger aria-labelledby={pageSizeLabelId} className="min-w-0" size="sm">
                <SelectValue />
              </SelectTrigger>
              <SelectPopup listProps={{ 'aria-labelledby': pageSizeLabelId }}>
                {pageSizes.map((size) => (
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
