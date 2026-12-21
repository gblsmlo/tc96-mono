'use client'

import type { ReactNode } from 'react'
import { DataTableExpandToggle } from '../../data-table/data-table-expand-toggle'
import type { DataTableColumnDef } from '../../data-table/data-table-features'
import { createDataTableRowDragColumn } from '../../data-table/data-table-row-drag-column'
import { createDataTableSelectColumn } from '../../data-table/data-table-select-column'
import { CollectionSortHeader } from '../../layout-shared/components/collection-sort-header'
import type { CollectionColumnDescription } from '../lib/resolve-collection-columns'
import { formatCollectionText } from '../lib/resolve-collection-texts'
import type { CollectionDefinition, CollectionRecordOf, CollectionTexts, CollectionTextsOf } from '../types/definition'
import type { CollectionCatalogsOf, CollectionCell, CollectionCellProps, CollectionIcon } from '../types/parts'
import type { CollectionAction } from '../types/state'

export type CollectionRow<D> = CollectionRecordOf<D> & object

export function recordField(record: unknown, field: string): unknown {
  return (record as Readonly<Record<string, unknown>>)[field]
}

const columnsWithoutRecordData: readonly string[] = ['actions', 'drag', 'select']

export interface CreateCollectionColumnsOptions<D extends CollectionDefinition, TOptions> {
  definition: D
  descriptions: readonly CollectionColumnDescription[]
  cells: Readonly<Record<string, CollectionCell<D, TOptions> | undefined>>
  texts: CollectionTextsOf<D>
  catalogs: CollectionCatalogsOf<D>
  icons: Readonly<Record<string, CollectionIcon | undefined>>
  options: TOptions
  locale: string
  timeZone: string | undefined
  report: (action: CollectionAction<D>) => void
  rowMenuOf: ((record: CollectionRow<D>) => ReactNode) | undefined
  onHeaderSort: (sortId: string) => void
}

export function createCollectionColumns<D extends CollectionDefinition, TOptions>({
  catalogs,
  cells,
  definition,
  descriptions,
  icons,
  locale,
  onHeaderSort,
  options,
  report,
  rowMenuOf,
  texts,
  timeZone,
}: Readonly<CreateCollectionColumnsOptions<D, TOptions>>): DataTableColumnDef<CollectionRow<D>>[] {
  const resolved: CollectionTexts = texts
  const labels = definition.labels as CollectionCellProps<D, TOptions>['labels']
  const drag = definition.reorder
    ? [
        createDataTableRowDragColumn<CollectionRow<D>>({
          getHandleLabel: (record) =>
            formatCollectionText(resolved.reorder.handle, {
              label: String(recordField(record, definition.record.label)),
            }),
          headerLabel: resolved.reorder.column,
        }),
      ]
    : []
  const select = definition.selection
    ? [
        createDataTableSelectColumn<CollectionRow<D>>({
          getRowLabel: (record) =>
            formatCollectionText(resolved.selectRecord, {
              label: String(recordField(record, definition.record.label)),
            }),
          selectAllLabel: resolved.selectAll,
        }),
      ]
    : []

  const headerOf = (description: CollectionColumnDescription): DataTableColumnDef<CollectionRow<D>>['header'] => {
    if (description.headerHidden) {
      return () => <span className="sr-only">{description.label}</span>
    }
    const { sort } = description
    if (sort === undefined) return description.label
    return ({ column }) => (
      <CollectionSortHeader
        align={description.align}
        direction={column.getIsSorted()}
        label={description.label}
        onSort={() => onHeaderSort(sort)}
      />
    )
  }

  const toggleLabelOf = (record: CollectionRow<D>, expanded: boolean) =>
    formatCollectionText(expanded ? resolved.collapseRecord : resolved.expandRecord, {
      label: String(recordField(record, definition.record.label)),
    })

  const columns = descriptions.map((description): DataTableColumnDef<CollectionRow<D>> => {
    const Cell = cells[description.id]
    return {
      cell: ({ column, row, table }) => {
        const content =
          Cell === undefined ? null : (
            <Cell
              catalogs={catalogs}
              icons={icons}
              labels={labels}
              locale={locale}
              options={options}
              record={row.original}
              report={report}
              texts={texts}
              timeZone={timeZone}
            />
          )
        const holdsTheTree =
          table.options.enableExpanding === true &&
          table.getVisibleLeafColumns().find(({ id }) => !columnsWithoutRecordData.includes(id))?.id === column.id
        return holdsTheTree ? (
          <DataTableExpandToggle getLabel={(current, expanded) => toggleLabelOf(current.original, expanded)} row={row}>
            {content}
          </DataTableExpandToggle>
        ) : (
          content
        )
      },
      header: headerOf(description),
      id: description.id,
      meta: {
        align: description.align,
        grow: description.grow,
        label: description.label,
        skeleton: description.skeleton,
      },
      ...(description.size === undefined ? {} : { size: description.size }),
    }
  })

  const rowMenu: DataTableColumnDef<CollectionRow<D>>[] =
    rowMenuOf === undefined
      ? []
      : [
          {
            cell: ({ row }) => rowMenuOf(row.original),
            enableHiding: false,
            header: () => <span className="sr-only">{resolved.actions}</span>,
            id: 'actions',
            meta: { align: 'end', label: resolved.actions, skeleton: 'none' },
            size: 56,
          },
        ]

  return [...drag, ...select, ...columns, ...rowMenu]
}
