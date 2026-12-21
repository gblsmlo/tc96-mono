import { flexRender, type RowData } from '@tanstack/react-table'
import { cn } from '@tc96/ui/lib/cn'
import { HEADER_ALIGN } from '../lib/constants'
import type { DataGridHeader } from '../lib/data-grid-features'
import type { DataGridColumnMeta } from '../types'
import { DataGridColumnTypeIcon } from './data-grid-column-type-icon'

export function DataGridColumnHeaderLabel<TData extends RowData>({
  header,
}: Readonly<{ header: DataGridHeader<TData> }>) {
  const meta = (header.column.columnDef.meta ?? {}) as DataGridColumnMeta

  return (
    <div
      className={cn(
        'flex min-w-0 flex-1 items-center gap-1.5 truncate px-1 font-medium',
        HEADER_ALIGN[meta.align ?? 'start'],
      )}
    >
      {meta.type ? <DataGridColumnTypeIcon aria-hidden="true" type={meta.type} /> : null}
      <span className="truncate">{flexRender(header.column.columnDef.header, header.getContext())}</span>
    </div>
  )
}
