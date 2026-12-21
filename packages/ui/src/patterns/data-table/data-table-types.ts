import type { EditableCellRow, EditableCellValueChange } from '../layout-shared/lib/editable-cell'
import type { RowDragAnnouncements, RowMove } from '../layout-shared/lib/row-reorder'

import type { CollectionDensity } from '../layout-shared/types/density'

export type { CollectionDensity }

/** Horizontal alignment of a column. */
export type DataTableAlign = 'start' | 'center' | 'end'

/** Row identity passed to editable cell callbacks. */
export type DataTableCellRow = EditableCellRow

/** Committed edit of a cell, reported by `onCellValueChange`. */
export type DataTableCellValueChange = EditableCellValueChange

/** Row reorder result: `{ rowId, fromIndex, toIndex, overRowId }`, with indexes in the pre-pagination row model. */
export type DataTableRowMove = RowMove

/** Spoken texts of the row drag, supplied by the consumer. */
export type DataTableRowDragAnnouncements = RowDragAnnouncements

/** Keys `useDataTable` merges into the table `meta`. */
export interface DataTableTableMeta {
  /** Current density, under the DataGrid key so its density submenu works on either view. */
  dataGridDensity?: CollectionDensity
  /** Called by the DataGrid density submenu. */
  onDataGridDensityChange?: (density: CollectionDensity) => void
  /** Edit handler read by `DataTableCell`; set when `onCellValueChange` is passed. */
  onDataTableCellValueChange?: (change: DataTableCellValueChange) => void
}
