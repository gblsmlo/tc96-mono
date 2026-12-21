import type { RowData } from '@tanstack/react-table'
import type { CSSProperties } from 'react'
import { GROW_COLUMN_MIN_WIDTH } from '../../layout-shared/lib/column-width'
import type { DataGridColumn } from './data-grid-features'

export interface ColumnLayout {
  pinned: false | 'start' | 'end'
  style: CSSProperties
}

export type ColumnLayouts = ReadonlyMap<string, ColumnLayout>

export interface ColumnSizing {
  growColumnIds: ReadonlySet<string>
  fillColumnId?: string
}

export const NO_COLUMN_SIZING: ColumnSizing = {
  growColumnIds: new Set(),
}

function columnStyle(size: number, fill: boolean, grow: boolean): CSSProperties {
  if (grow) {
    return {
      flex: `1 1 ${GROW_COLUMN_MIN_WIDTH}px`,
      minWidth: GROW_COLUMN_MIN_WIDTH,
    }
  }
  return {
    flex: `${fill ? 1 : 0} 0 ${size}px`,
    minWidth: size,
    width: size,
  }
}

function pinnedColumnStyle<TData extends RowData>(
  column: DataGridColumn<TData>,
  pinned: ColumnLayout['pinned'],
  sizing: ColumnSizing,
): CSSProperties {
  const base = columnStyle(
    column.getSize(),
    !pinned && column.id === sizing.fillColumnId,
    !pinned && sizing.growColumnIds.has(column.id),
  )
  if (pinned === 'start') {
    return {
      ...base,
      insetInlineStart: column.getStart('start'),
      position: 'sticky',
      zIndex: 5,
    }
  }
  if (pinned === 'end') {
    return {
      ...base,
      insetInlineEnd: column.getAfter('end'),
      position: 'sticky',
      zIndex: 5,
    }
  }
  return base
}

function sameStyle(a: CSSProperties, b: CSSProperties) {
  const keys = Object.keys(a) as (keyof CSSProperties)[]
  return keys.length === Object.keys(b).length && keys.every((key) => a[key] === b[key])
}

export function gridMinWidthOf<TData extends RowData>(columns: readonly DataGridColumn<TData>[], sizing: ColumnSizing) {
  return columns.reduce(
    (total, column) => total + (sizing.growColumnIds.has(column.id) ? GROW_COLUMN_MIN_WIDTH : column.getSize()),
    0,
  )
}

export function resolveColumnLayout<TData extends RowData>(
  column: DataGridColumn<TData>,
  sizing: ColumnSizing = NO_COLUMN_SIZING,
): ColumnLayout {
  const pinned = column.getIsPinned()
  return { pinned, style: pinnedColumnStyle(column, pinned, sizing) }
}

export function buildColumnLayouts<TData extends RowData>(
  columns: readonly DataGridColumn<TData>[],
  sizing: ColumnSizing = NO_COLUMN_SIZING,
  previous?: ColumnLayouts,
): ColumnLayouts {
  const layouts = new Map<string, ColumnLayout>()
  for (const column of columns) {
    const pinned = column.getIsPinned()
    const style = pinnedColumnStyle(column, pinned, sizing)
    const before = previous?.get(column.id)
    layouts.set(
      column.id,
      before && before.pinned === pinned && sameStyle(before.style, style) ? before : { pinned, style },
    )
  }
  if (previous && previous.size === layouts.size) {
    const before = [...previous]
    const unchanged = [...layouts].every(
      ([id, layout], index) => before[index]?.[0] === id && before[index]?.[1] === layout,
    )
    if (unchanged) return previous
  }
  return layouts
}
