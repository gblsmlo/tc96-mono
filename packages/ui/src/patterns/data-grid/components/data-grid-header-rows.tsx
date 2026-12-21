// biome-ignore-all lint/a11y/useSemanticElements: the WAI-ARIA grid pattern is used instead of table layout elements so the body can be virtualized

'use client'

import type { RowData } from '@tanstack/react-table'
import { cn } from '@tc96/ui/lib/cn'
import type { ReactNode } from 'react'
import { BAR_ROW_HEIGHT_CLASS } from '../../layout-shared/lib/layout-metrics'
import { type ColumnLayouts, type ColumnSizing, gridMinWidthOf, resolveColumnLayout } from '../lib/column-layout'
import type { DataGridHeader, DataGridTable } from '../lib/data-grid-features'

const EXPAND_SLOT_INSET_CLASS = 'ps-[calc(--spacing(1.5)+--spacing(8))] sm:ps-[calc(--spacing(1.5)+--spacing(7))]'

export interface DataGridHeaderRowsProps<TData extends RowData> {
  columnLayouts: ColumnLayouts
  expandInsetColumnId?: string
  sizing: ColumnSizing
  renderHeader: (header: DataGridHeader<TData>) => ReactNode
  table: DataGridTable<TData>
}

export function DataGridHeaderRows<TData extends RowData>({
  columnLayouts,
  expandInsetColumnId,
  renderHeader,
  sizing,
  table,
}: DataGridHeaderRowsProps<TData>) {
  const totalSize = gridMinWidthOf(table.getVisibleLeafColumns(), sizing)

  return (
    <div
      className="sticky top-0 z-10 grid border-b bg-[color-mix(in_srgb,var(--card),var(--color-black)_2%)] dark:bg-[color-mix(in_srgb,var(--card),var(--color-white)_2%)]"
      data-slot="data-grid-header"
      role="rowgroup"
      style={{ minWidth: totalSize }}
    >
      {table.getHeaderGroups().map((headerGroup, rowIndex) => (
        <div
          aria-rowindex={rowIndex + 1}
          className="flex w-full"
          data-slot="data-grid-header-row"
          key={headerGroup.id}
          role="row"
          style={{ minWidth: totalSize }}
          tabIndex={-1}
        >
          {headerGroup.headers.map((header, columnIndex) => {
            const sorted = header.column.getIsSorted()
            const layout = columnLayouts.get(header.column.id) ?? resolveColumnLayout(header.column, sizing)
            return (
              <div
                aria-colindex={columnIndex + 1}
                aria-sort={
                  sorted === 'asc'
                    ? 'ascending'
                    : sorted === 'desc'
                      ? 'descending'
                      : header.column.getCanSort()
                        ? 'none'
                        : undefined
                }
                className={cn(
                  'relative flex items-center border-e px-1.5 text-muted-foreground last:border-e-0 data-[pinned]:bg-[color-mix(in_srgb,var(--card),var(--color-black)_2%)] dark:data-[pinned]:bg-[color-mix(in_srgb,var(--card),var(--color-white)_2%)]',
                  BAR_ROW_HEIGHT_CLASS,
                  header.column.id === expandInsetColumnId && EXPAND_SLOT_INSET_CLASS,
                )}
                data-column-id={header.column.id}
                data-pinned={layout?.pinned || undefined}
                data-slot="data-grid-header-cell"
                key={header.id}
                role="columnheader"
                style={layout?.style}
                tabIndex={-1}
              >
                {header.isPlaceholder ? null : renderHeader(header)}
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )
}
