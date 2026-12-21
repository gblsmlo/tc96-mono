import { isGrowColumn, minWidthOf, type WidthColumn } from '../layout-shared/lib/column-width'

export const NON_LABEL_COLUMN_IDS: readonly string[] = ['select', 'actions', 'drag']

/** Start padding that lines a label column up with the group title. The chevron in that cell holds the title at 36px. */
export const GROUP_LABEL_INSET_CLASS = 'ps-9'

/** Column whose header and cells share the group title's start. Absent when a select column holds the chevron. */
export function groupLabelInsetColumnId(columns: readonly { id: string }[]): string | undefined {
  const index = columns.findIndex((column) => !NON_LABEL_COLUMN_IDS.includes(column.id))
  if (index < 0) return undefined
  const selectBefore = columns.slice(0, index).some((column) => column.id === 'select')
  if (selectBefore) return undefined
  return columns[index]?.id
}

/** Start padding of the first data column header when rows expand: the cell padding plus the toggle slot of `DataTableExpandToggle`, which is `size-7` below `sm` and `size-6` from `sm`, and a `gap-1`. */
export const EXPAND_SLOT_INSET_CLASS =
  'ps-[calc(--spacing(2.5)+--spacing(8))] sm:ps-[calc(--spacing(2.5)+--spacing(7))]'

export const FIXED_TABLE_CLASS = 'table-fixed [&_td]:overflow-hidden [&_td]:text-ellipsis [&_th]:overflow-hidden'

export const tableMinWidthOf = (columns: readonly WidthColumn[], resizedColumnIds: readonly string[] = []) =>
  minWidthOf(columns, (column) => isGrowColumn(column, resizedColumnIds))

const isFixedColumnId = (id: string) => NON_LABEL_COLUMN_IDS.includes(id)

export function DataTableColGroup({
  columns,
  resizedColumnIds = [],
}: Readonly<{
  columns: readonly WidthColumn[]
  resizedColumnIds?: readonly string[]
}>) {
  const hasGrowColumn = columns.some((column) => isGrowColumn(column, resizedColumnIds))
  const spreads = (column: WidthColumn) =>
    !hasGrowColumn && !isFixedColumnId(column.id) && !resizedColumnIds.includes(column.id)
  const spreadTotal = columns.filter(spreads).reduce((total, column) => total + column.getSize(), 0)

  return (
    <colgroup>
      {columns.map((column) => (
        <col
          key={column.id}
          style={
            isGrowColumn(column, resizedColumnIds)
              ? undefined
              : spreads(column) && spreadTotal > 0
                ? { width: `${(column.getSize() / spreadTotal) * 100}%` }
                : { width: column.getSize() }
          }
        />
      ))}
    </colgroup>
  )
}
