import type { ColumnWidthMeta } from '../layout-shared/lib/column-width'
import type { RowDragAnnouncements, RowMove } from '../layout-shared/lib/row-reorder'
import type { CellSkeletonShape } from '../layout-shared/types/cell-skeleton'

/**
 * How `DataGridCell` renders a column. `custom` leaves the cell to the column
 * `cell` renderer.
 */
export type DataGridCellVariant = 'text' | 'number' | 'select' | 'checkbox' | 'date' | 'badge' | 'custom'

/** Column types whose icon the header shows. */
export const DATA_GRID_COLUMN_TYPES = [
  'title',
  'text',
  'number',
  'select',
  'multi-select',
  'status',
  'date',
  'formula',
  'relation',
  'rollup',
  'person',
  'file',
  'checkbox',
  'url',
  'email',
  'phone',
  'created-time',
  'created-by',
  'last-edited-time',
  'last-edited-by',
  'button',
  'id',
  'place',
] as const

/** One of `DATA_GRID_COLUMN_TYPES`. */
export type DataGridColumnType = (typeof DATA_GRID_COLUMN_TYPES)[number]

/** Horizontal alignment of a cell: `start`, `center` or `end`. */
export type DataGridAlign = 'start' | 'center' | 'end'

export type { CollectionDensity } from '../layout-shared/types/density'

/** A choice of a `select` or `badge` column. */
export interface DataGridSelectOption {
  /** Text shown for the option. */
  label: string
  /** Value stored in the cell. */
  value: string
}

/** Value an editable cell commits, reported through `onCellValueChange`. */
export interface DataGridCellValueChange {
  /** Column of the edited cell. */
  columnId: string
  /** Row id of the edited cell. */
  rowId: string
  /** New value, always a string. The consumer parses it. */
  value: string
}

/** Read-only view of a row handed to `validate` and `getCellError`. */
export interface DataGridCellRow {
  /** Row id. */
  readonly id: string
  /** Position of the row in `data`. */
  readonly index: number
  /** Row data as passed to `useDataGrid`. */
  readonly original: unknown
}

/**
 * Move reported by `onRowMove` once per drop: `rowId`, `fromIndex`, `toIndex`
 * and `overRowId`. Indexes are positions in the filtered collection.
 */
export type DataGridRowMove = RowMove

/**
 * Spoken texts of a row drag (`start`, `over`, `end`, `instructions`).
 * Positions are 0-based among the rendered rows.
 */
export type DataGridRowDragAnnouncements = RowDragAnnouncements

/** Column `meta` the grid reads. */
export interface DataGridColumnMeta extends ColumnWidthMeta {
  /** How the cell renders. Defaults to `text`. */
  variant?: DataGridCellVariant
  /** Column type that adds an icon to the header. */
  type?: DataGridColumnType
  /** Cell alignment. Defaults to `start`. */
  align?: DataGridAlign
  /**
   * Placeholder the column's cells draw while the grid loads. Defaults to
   * `control` when `loadingAnatomy.cell` is `control`, else `text`.
   */
  skeleton?: CellSkeletonShape
  /**
   * Display name of the column in menus and accessible names. Defaults to the
   * column id.
   */
  label?: string
  /** Locale of the `date` variant. Defaults to `pt-BR`. */
  locale?: string
  /** Text of an empty `select` trigger or `badge` cell. */
  placeholder?: string
  /** Choices of the `select` and `badge` variants. */
  options?: DataGridSelectOption[]
  /**
   * Makes a `text`, `number` or `select` cell editable. Needs
   * `onCellValueChange`.
   */
  editable?: boolean
  /**
   * Returns an error message to flag a cell invalid from outside, such as a
   * server error. A new answer reaches the cell only when `columns` or
   * `tableOptions.meta` change identity.
   */
  getCellError?: (row: DataGridCellRow, columnId: string) => string | undefined
  /**
   * Returns an error message for the typed value of an editable `text` or
   * `number` cell. While it does, the cell is invalid and nothing commits.
   */
  validate?: (value: string, row: DataGridCellRow) => string | undefined
  /** Formats what the `text` or `number` trigger shows. */
  formatValue?: (value: string) => string
  /** Accessible name of an empty editable cell. */
  emptyLabel?: string
  /** Time zone of the `date` variant. Defaults to the viewer's zone. */
  timeZone?: string
  /**
   * Accessible name of an editable cell trigger, given the column label and
   * the displayed value.
   */
  getCellLabel?: (columnLabel: string, displayValue: string) => string
  /**
   * `Badge` variant of the `select` and `badge` variants. Defaults to
   * `secondary`.
   */
  badgeVariant?: 'primary' | 'secondary' | 'outline' | 'destructive' | 'success' | 'warning' | 'info' | 'error'
}
