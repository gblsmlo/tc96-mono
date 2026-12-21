'use client'

import type { RowData } from '@tanstack/react-table'
import { Checkbox } from '@tc96/ui/checkbox'
import { Skeleton } from '@tc96/ui/skeleton'
import { CollectionHeaderSelect } from '../layout-shared/components/collection-header-select'
import type { DataTableColumnDef } from './data-table-features'

/** Options of `createDataTableSelectColumn`. */
export interface CreateDataTableSelectColumnOptions<TData extends RowData> {
  /** Accessible name of the select-all checkbox. Defaults to `Selecionar todos os registros`. */
  selectAllLabel?: string
  /** Accessible name of a row checkbox. Defaults to `Selecionar registro`. */
  getRowLabel?: (row: TData) => string
  /** Column width in pixels. Defaults to 40. */
  size?: number
}

const checkboxSkeleton = () => <Skeleton className="size-4.5 rounded-[.25rem] sm:size-4" />

/** Column `select` with a select-all checkbox for the page and one checkbox per row. Not sortable, hideable, pinnable or resizable. */
export function createDataTableSelectColumn<TData extends RowData>(
  options: CreateDataTableSelectColumnOptions<TData> = {},
): DataTableColumnDef<TData> {
  return {
    id: 'select',
    size: options.size ?? 40,
    enableSorting: false,
    enableHiding: false,
    enablePinning: false,
    enableResizing: false,
    meta: { skeleton: checkboxSkeleton },
    header: ({ table }) => (
      <CollectionHeaderSelect
        aria-label={options.selectAllLabel ?? 'Selecionar todos os registros'}
        checked={table.getIsAllPageRowsSelected()}
        indeterminate={table.getIsSomePageRowsSelected() && !table.getIsAllPageRowsSelected()}
        onCheckedChange={(checked) => table.toggleAllPageRowsSelected(Boolean(checked))}
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        aria-label={options.getRowLabel?.(row.original) ?? 'Selecionar registro'}
        checked={row.getIsSelected()}
        disabled={!row.getCanSelect()}
        onCheckedChange={(checked) => row.toggleSelected(Boolean(checked))}
      />
    ),
  }
}
