import type { DataTableColumnDef } from '@tc96/ui/patterns/data-table/data-table-features'
import { createDataTableSelectColumn } from '@tc96/ui/patterns/data-table/data-table-select-column'
import {
  DocumentsAccessField,
  DocumentsCreatedAtField,
  DocumentsCreatedByField,
  type DocumentsFieldContext,
  DocumentsLinkedToField,
  DocumentsNameField,
  DocumentsSizeField,
  DocumentsTypeField,
  documentsSizeOf,
} from './documents-fields'
import { documentsTypeOf } from './documents-options'
import { DocumentsRowActions, hasDocumentsRowActions } from './documents-row-actions'
import type { DocumentsRecord } from './types'

export function createDocumentsColumns(
  context: DocumentsFieldContext,
  selectable: boolean,
): DataTableColumnDef<DocumentsRecord>[] {
  const { labels } = context
  const column = (id: keyof typeof labels.columns) => ({
    header: labels.columns[id],
    id,
    meta: { label: labels.columns[id] },
  })

  return [
    ...(selectable
      ? [
          createDataTableSelectColumn<DocumentsRecord>({
            getRowLabel: (item) => labels.selectRecord(item.name),
            selectAllLabel: labels.selectAll,
          }),
        ]
      : []),
    {
      ...column('name'),
      accessorFn: (item) => item.name,
      cell: ({ row }) => <DocumentsNameField context={context} item={row.original} />,
      size: 340,
    },
    {
      ...column('type'),
      accessorFn: (item) => documentsTypeOf(item),
      cell: ({ row }) => <DocumentsTypeField context={context} item={row.original} />,
      size: 150,
    },
    {
      ...column('linkedTo'),
      accessorFn: (item) => item.linkedTo,
      cell: ({ row }) => <DocumentsLinkedToField context={context} item={row.original} />,
      size: 220,
    },
    {
      ...column('access'),
      accessorFn: (item) => item.access,
      cell: ({ row }) => <DocumentsAccessField context={context} item={row.original} />,
      size: 170,
    },
    {
      ...column('createdBy'),
      accessorFn: (item) => item.createdById,
      cell: ({ row }) => <DocumentsCreatedByField context={context} item={row.original} />,
      size: 190,
    },
    {
      ...column('createdAt'),
      accessorFn: (item) => item.createdAt,
      cell: ({ row }) => <DocumentsCreatedAtField context={context} item={row.original} />,
      size: 140,
    },
    {
      ...column('size'),
      accessorFn: (item) => documentsSizeOf(item),
      cell: ({ row }) => <DocumentsSizeField context={context} item={row.original} />,
      meta: { align: 'end', label: labels.columns.size },
      size: 110,
    },
    ...(hasDocumentsRowActions(context)
      ? [
          {
            cell: ({ row }) => <DocumentsRowActions context={context} item={row.original} />,
            enableSorting: false,
            header: () => <span className="sr-only">{labels.columns.actions}</span>,
            id: 'actions',
            meta: { align: 'end', label: labels.columns.actions },
            size: 56,
          } satisfies DataTableColumnDef<DocumentsRecord>,
        ]
      : []),
  ]
}
