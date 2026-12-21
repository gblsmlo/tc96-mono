// biome-ignore-all lint/a11y/useSemanticElements: the WAI-ARIA grid pattern is used instead of table layout elements so the body can be virtualized

'use client'

import { CaretDownIcon, CaretRightIcon } from '@phosphor-icons/react'
import type { Row, RowData } from '@tanstack/react-table'
import { Button } from '@tc96/ui/button'
import { cn } from '@tc96/ui/lib/cn'
import { memo, type ReactNode } from 'react'
import { CollectionGroupLabel } from '../../layout-shared/components/collection-group-label'
import { BAR_ROW_HEIGHT_CLASS, CELL_INSET_CLASS } from '../../layout-shared/lib/layout-metrics'
import type { ColumnLayouts } from '../lib/column-layout'
import { CELL_ALIGN } from '../lib/constants'
import type { DataGridColumn, DataGridFeatures } from '../lib/data-grid-features'

/** Argument of `renderGroupCell`, describing one cell of a group row. */
export interface DataGridGroupCellContext<TData extends RowData> {
  /** Whether the group is collapsed. */
  collapsed: boolean
  /** Column the cell sits under. */
  column: DataGridColumn<TData>
  /** Number of rows of the group on the current page. */
  count: number
  /** Group value. */
  group: string
  /** Rows of the group on the current page, collapsed ones included. */
  rows: readonly Row<DataGridFeatures, TData>[]
}

export interface DataGridGroupRowProps<TData extends RowData> {
  ariaRowIndex: number
  collapsed: boolean
  columnLayouts?: ColumnLayouts
  columns?: readonly DataGridColumn<TData>[]
  count: number
  group: string
  labelColumnId?: string
  onToggle: (group: string, collapsed: boolean) => void
  getGroupToggleLabel?: (group: string, collapsed: boolean) => string
  renderGroupCell?: (context: DataGridGroupCellContext<TData>) => ReactNode
  rows?: readonly Row<DataGridFeatures, TData>[]
}

const defaultGroupToggleLabel = (group: string, collapsed: boolean) =>
  collapsed ? `Expandir ${group}` : `Recolher ${group}`

function DataGridGroupToggle({
  className,
  collapsed,
  getGroupToggleLabel = defaultGroupToggleLabel,
  group,
  onToggle,
}: Pick<DataGridGroupRowProps<RowData>, 'collapsed' | 'getGroupToggleLabel' | 'group' | 'onToggle'> & {
  className?: string
}) {
  return (
    <Button
      aria-expanded={!collapsed}
      aria-label={getGroupToggleLabel(group, collapsed)}
      className={className}
      onClick={() => onToggle(group, !collapsed)}
      size="icon-sm"
      variant="ghost"
    >
      {collapsed ? <CaretRightIcon aria-hidden="true" /> : <CaretDownIcon aria-hidden="true" />}
    </Button>
  )
}

function DataGridGroupRowView<TData extends RowData>({
  ariaRowIndex,
  collapsed,
  columnLayouts,
  columns,
  count,
  getGroupToggleLabel,
  group,
  labelColumnId,
  onToggle,
  renderGroupCell,
  rows = [],
}: DataGridGroupRowProps<TData>) {
  const toggleProps = { collapsed, getGroupToggleLabel, group, onToggle }
  const labelIndex = Math.max(columns?.findIndex((column) => column.id === labelColumnId) ?? 0, 0)
  const inlineToggle = <DataGridGroupToggle className="-me-2 sm:-me-1" {...toggleProps} />
  const label = (withToggle: boolean) => (
    <CollectionGroupLabel
      count={count}
      label={group}
      slot="data-grid-group"
      toggle={withToggle ? inlineToggle : undefined}
    />
  )

  if (!(renderGroupCell && columns)) {
    const labelStart = columns?.[labelIndex]?.getStart() ?? 0
    return (
      <div
        aria-rowindex={ariaRowIndex}
        className={cn('flex items-center border-b bg-muted/40 font-medium', BAR_ROW_HEIGHT_CLASS)}
        data-collapsed={collapsed ? 'true' : undefined}
        data-slot="data-grid-group-row"
        role="row"
        tabIndex={-1}
      >
        <div className="flex min-w-0 items-center" role="gridcell" tabIndex={-1}>
          {labelStart ? (
            <span className="flex shrink-0 justify-center" style={{ width: labelStart }}>
              <DataGridGroupToggle {...toggleProps} />
            </span>
          ) : null}
          <span className={cn('min-w-0', labelStart ? CELL_INSET_CLASS : 'ps-1 pe-2.5')}>{label(!labelStart)}</span>
        </div>
      </div>
    )
  }

  return (
    <div
      aria-rowindex={ariaRowIndex}
      className={cn('flex w-full items-center border-b bg-muted/40 font-medium', BAR_ROW_HEIGHT_CLASS)}
      data-collapsed={collapsed ? 'true' : undefined}
      data-slot="data-grid-group-row"
      role="row"
      tabIndex={-1}
    >
      {columns.map((column, columnIndex) => {
        const layout = columnLayouts?.get(column.id)
        const isLabelColumn = columnIndex === labelIndex
        const isToggleColumn = labelIndex > 0 && columnIndex === 0
        return (
          <div
            aria-colindex={columnIndex + 1}
            className={cn(
              'flex min-w-0 items-center gap-1 self-stretch overflow-hidden data-[pinned]:bg-[color-mix(in_srgb,var(--muted)_40%,var(--background))]',
              isToggleColumn ? 'justify-center' : isLabelColumn && labelIndex === 0 ? 'ps-1 pe-2.5' : CELL_INSET_CLASS,
              !isToggleColumn && CELL_ALIGN[column.columnDef.meta?.align ?? 'start'],
            )}
            data-column-id={column.id}
            data-pinned={layout?.pinned || undefined}
            data-slot="data-grid-group-cell"
            key={column.id}
            role="gridcell"
            style={layout?.style}
            tabIndex={-1}
          >
            {isToggleColumn ? (
              <DataGridGroupToggle {...toggleProps} />
            ) : isLabelColumn ? (
              label(labelIndex === 0)
            ) : columnIndex < labelIndex ? null : (
              renderGroupCell({ collapsed, column, count, group, rows })
            )}
          </div>
        )
      })}
    </div>
  )
}

export const DataGridGroupRow = memo(DataGridGroupRowView) as typeof DataGridGroupRowView
