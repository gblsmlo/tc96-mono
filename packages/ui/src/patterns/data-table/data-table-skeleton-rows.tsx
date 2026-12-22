'use client'

import { TableCell, TableRow } from '@tc96/ui/table'
import { cn } from '@tc96/ui/lib/cn'
import { CellSkeleton } from '../layout-shared/components/cell-skeleton'
import { skeletonKeys } from '../layout-shared/lib/skeleton-keys'
import type { CellSkeletonShape } from '../layout-shared/types/cell-skeleton'
import { columnAlignClass } from './data-table-align'
import { GROUP_LABEL_INSET_CLASS } from './data-table-col-group'

/** Shape of a skeleton row while the table loads, so it keeps the height of a loaded row. */
export interface DataTableRowSkeletonAnatomy {
  /** Placeholder of the cells after the first: `text` (20px) or `control` (24px). */
  cell?: 'control' | 'text'
  /** Placeholder lines in the first column with an accessor. */
  lines?: 1 | 2
}

interface SkeletonColumn {
  accessorFn?: unknown
  columnDef: { meta?: unknown }
  id: string
}

export interface DataTableSkeletonRowsProps {
  anatomy: DataTableRowSkeletonAnatomy
  columns: readonly SkeletonColumn[]
  insetColumnId?: string
  label: string
  loadingMore?: boolean
  rowCount: number
  scope: string
}

const shapeOf = (
  column: SkeletonColumn,
  index: number,
  linesColumnIndex: number,
  anatomy: DataTableRowSkeletonAnatomy,
): CellSkeletonShape => {
  const declared = (column.columnDef.meta as { skeleton?: CellSkeletonShape } | undefined)?.skeleton
  if (declared) return declared
  if (index === linesColumnIndex && anatomy.lines === 2) return 'title'
  return anatomy.cell === 'control' ? 'control' : 'text'
}

export function DataTableSkeletonRows({
  anatomy,
  columns,
  insetColumnId,
  label,
  loadingMore = false,
  rowCount,
  scope,
}: DataTableSkeletonRowsProps) {
  const linesColumnIndex = Math.max(
    columns.findIndex((column) => column.accessorFn),
    0,
  )
  const shapes = columns.map((column, index) => shapeOf(column, index, linesColumnIndex, anatomy))

  return skeletonKeys(scope, rowCount).map((rowKey) => (
    <TableRow
      data-cell={anatomy.cell ?? 'text'}
      data-lines={anatomy.lines ?? 1}
      data-loading-more={loadingMore ? 'true' : undefined}
      key={rowKey}
    >
      {columns.map((column, index) => (
        <TableCell
          className={cn(columnAlignClass(column), column.id === insetColumnId && GROUP_LABEL_INSET_CLASS) || undefined}
          key={`${rowKey}-${column.id}`}
        >
          {index === 0 ? (
            <output aria-busy="true" className="sr-only">
              {label}
            </output>
          ) : null}
          <CellSkeleton shape={shapes[index] ?? 'text'} />
        </TableCell>
      ))}
    </TableRow>
  ))
}
