'use client'

import { Skeleton } from '@tc96/ui/skeleton'
import { TableCell, TableRow } from '@tc96/ui/table'
import { cn } from '@tc96/ui/lib/cn'
import { skeletonKeys } from '../collection/shared/lib/skeleton-keys'

/** Shape of a skeleton row while the table loads, so it keeps the height of a loaded row. */
export interface DataTableRowSkeletonAnatomy {
  /** Placeholder of the cells after the first: `text` (20px) or `control` (24px). */
  cell?: 'control' | 'text'
  /** Placeholder lines in the first column with an accessor. */
  lines?: 1 | 2
}

export interface DataTableSkeletonRowsProps {
  anatomy: DataTableRowSkeletonAnatomy
  columnCount: number
  label: string
  linesColumnIndex: number
  loadingMore?: boolean
  rowCount: number
  scope: string
}

export function DataTableSkeletonRows({
  anatomy,
  columnCount,
  label,
  linesColumnIndex,
  loadingMore = false,
  rowCount,
  scope,
}: DataTableSkeletonRowsProps) {
  return skeletonKeys(scope, rowCount).map((rowKey) => (
    <TableRow
      data-cell={anatomy.cell ?? 'text'}
      data-lines={anatomy.lines ?? 1}
      data-loading-more={loadingMore ? 'true' : undefined}
      key={rowKey}
    >
      {skeletonKeys(rowKey, columnCount).map((cellKey, index) => (
        <TableCell key={cellKey}>
          {index === 0 ? (
            <output aria-busy="true" className="sr-only">
              {label}
            </output>
          ) : null}
          {index === linesColumnIndex && anatomy.lines === 2 ? (
            <div className="flex min-w-4 flex-col">
              <Skeleton className="my-0.5 h-4 w-full" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          ) : (
            <Skeleton className={cn('min-w-4 w-full', anatomy.cell === 'control' ? 'h-6' : 'my-0.5 h-4')} />
          )}
        </TableCell>
      ))}
    </TableRow>
  ))
}
