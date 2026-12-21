export interface ColumnWidthMeta {
  /**
   * Shares the spare width equally with the other `grow` columns, never below
   * 96px. Without it the column keeps its `size`. A column the person
   * resized, or a pinned grid column, keeps its size either way.
   */
  grow?: boolean
}

export const GROW_COLUMN_MIN_WIDTH = 96

export interface WidthColumn {
  columnDef: { meta?: unknown }
  getSize: () => number
  id: string
}

export function isGrowColumn(column: WidthColumn, resizedColumnIds: readonly string[] = []) {
  return Boolean((column.columnDef.meta as ColumnWidthMeta | undefined)?.grow) && !resizedColumnIds.includes(column.id)
}

export function minWidthOf<TColumn extends WidthColumn>(
  columns: readonly TColumn[],
  isGrow: (column: TColumn) => boolean,
) {
  return columns.reduce((total, column) => total + (isGrow(column) ? GROW_COLUMN_MIN_WIDTH : column.getSize()), 0)
}
