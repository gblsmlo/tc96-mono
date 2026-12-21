// biome-ignore-all lint/a11y/useSemanticElements: the WAI-ARIA grid pattern is used instead of table layout elements so the body can be virtualized

'use client'

import { cn } from '@tc96/ui/lib/cn'
import { CellSkeleton } from '../../layout-shared/components/cell-skeleton'
import { CELL_INSET_CLASS } from '../../layout-shared/lib/layout-metrics'
import type { ColumnLayouts } from '../lib/column-layout'
import { CELL_ALIGN, CELL_DENSITY, ROW_DENSITY, ROW_HEIGHT } from '../lib/constants'
import type { CollectionDensity, DataGridColumnMeta } from '../types'

/** Shape of the skeleton rows shown while loading. */
export interface DataGridRowSkeletonAnatomy {
  /**
   * `control` for 24px cells (property surfaces) or `text` for 20px cells.
   * Defaults to `text`.
   */
  cell?: 'control' | 'text'
}

export interface DataGridSkeletonRowsProps {
  anatomy?: DataGridRowSkeletonAnatomy
  columns: readonly {
    id: string
    columnDef: { meta?: DataGridColumnMeta | undefined }
  }[]
  columnLayouts: ColumnLayouts
  density: CollectionDensity
  headerRowCount: number
  label: string
  loadingMore?: boolean
  rowIds: readonly string[]
  rowIndexOffset?: number
  virtualStart?: number
}

export function DataGridSkeletonRows({
  anatomy = {},
  columns,
  columnLayouts,
  density,
  headerRowCount,
  label,
  loadingMore,
  rowIds,
  rowIndexOffset = 0,
  virtualStart,
}: DataGridSkeletonRowsProps) {
  return rowIds.map((rowId, rowIndex) => (
    <div
      aria-rowindex={headerRowCount + rowIndexOffset + rowIndex + 1}
      className={cn(
        'flex w-full border-b last:border-b-0',
        ROW_DENSITY[density],
        virtualStart !== undefined && 'absolute start-0 top-0',
      )}
      data-cell={anatomy.cell ?? 'text'}
      data-loading-more={loadingMore ? 'true' : undefined}
      key={rowId}
      role="row"
      style={
        virtualStart === undefined
          ? undefined
          : {
              height: ROW_HEIGHT[density],
              transform: `translateY(${virtualStart + rowIndex * ROW_HEIGHT[density]}px)`,
            }
      }
      tabIndex={-1}
    >
      {columns.map((column, columnIndex) => {
        const columnId = column.id
        const meta = column.columnDef.meta
        const layout = columnLayouts.get(columnId)
        return (
          <div
            aria-colindex={columnIndex + 1}
            className={cn(
              'flex items-center border-e last:border-e-0 data-[pinned]:bg-background',
              CELL_INSET_CLASS,
              CELL_DENSITY[density],
              CELL_ALIGN[meta?.align ?? 'start'],
            )}
            data-column-id={columnId}
            data-pinned={layout?.pinned || undefined}
            key={columnId}
            role="gridcell"
            style={layout?.style}
            tabIndex={-1}
          >
            {columnIndex === 0 ? (
              <output aria-busy="true" className="sr-only">
                {label}
              </output>
            ) : null}
            <CellSkeleton shape={meta?.skeleton ?? (anatomy.cell === 'control' ? 'control' : 'text')} />
          </div>
        )
      })}
    </div>
  ))
}
