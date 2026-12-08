'use client'

import type { RowData } from '@tanstack/react-table'
import {
  type CollectionCalendarViewProps,
  type CollectionGalleryViewProps,
  type CollectionKanbanViewProps,
  CollectionLayoutOutlet,
  type CollectionLayoutOutletProps,
} from '@tc96/ui/patterns/collection/composition/collection-layout-outlet'
import { CollectionProvider } from '@tc96/ui/patterns/collection/store/collection-provider'
import type { DataTableSelectionActionsProp } from '@tc96/ui/patterns/data-table/data-table'
import type { DataTableTable } from '@tc96/ui/patterns/data-table/data-table-features'
import { type ReactNode, useMemo } from 'react'
import type { DataCollectionMode } from './types'
import { useControllable } from './use-controllable'

const layoutOf = {
  calendar: 'calendar',
  gallery: 'gallery',
  kanban: 'kanban',
  list: 'list',
  table: 'datatable',
} as const satisfies Record<DataCollectionMode, string>

export type DataCollectionDefinition<TRecord extends RowData> = CollectionLayoutOutletProps<TRecord>['collection']

export interface DataCollectionProps<TRecord extends RowData> {
  /** Props of the calendar layout; the calendar is available only when set. */
  calendar?: CollectionCalendarViewProps<TRecord>
  /** Collapses a group that has no records. Defaults to `true`. */
  collapseEmptyGroups?: boolean
  /** Ids of the collapsed groups; the block keeps them locally when absent. */
  collapsedGroupIds?: readonly string[]
  /** Props of the collection pattern that renders the records. */
  collection: DataCollectionDefinition<TRecord>
  /** Text shown inside a group that has no records. */
  emptyGroupMessage?: string
  /** Text shown when there are no records. */
  emptyMessage: string
  /** Content rendered at the bottom. */
  footer?: ReactNode
  /** Props of the gallery layout; the gallery is available only when set. */
  gallery?: CollectionGalleryViewProps<TRecord>
  /** Returns the accessible name of a group toggle from the group name and its state. */
  getGroupToggleLabel?: (group: string, collapsed: boolean) => string
  /** Tells whether a record can be opened. */
  getRowCanOpen?: (record: TRecord) => boolean
  /** Returns the accessible name of the open action of a record. */
  getRowOpenLabel?: (record: TRecord) => string
  /** The grouping of the records; `null` means no grouping. The block keeps it locally when absent. */
  groupBy?: string | null
  /** Props of the Kanban layout; the Kanban is available only when set. */
  kanban?: CollectionKanbanViewProps<TRecord>
  /** Accessible name of the element. */
  label: string
  /** Props of the list header; the list shows a header only when set. */
  listHeader?: ReactNode
  /** Shows a loading row at the end while more records load. */
  loadingMore?: boolean
  /** The active layout. The block keeps it locally when absent. */
  mode: DataCollectionMode
  /** Called with the collapsed group ids when the user collapses or expands a group. */
  onCollapsedGroupIdsChange?: (groupIds: readonly string[]) => void
  /** Called when the user scrolls to the end of the list. */
  onEndReached?: () => void
  /** Called with the new grouping when the user changes it. */
  onGroupByChange?: (groupBy: string | null) => void
  /** Called with the record the user opens; rows and titles open only when set. */
  onOpen?: (record: TRecord) => void
  /** Renders one record as a gallery card. */
  renderGalleryRecord?: (record: TRecord) => ReactNode
  /** Renders one record as a Kanban card. */
  renderKanbanRecord?: (record: TRecord) => ReactNode
  /** Renders one record as a list row. */
  renderListRecord?: (record: TRecord) => ReactNode
  /** Actions of the selection bar. */
  selectionActions?: DataTableSelectionActionsProp<TRecord>
  /** Props of the table layout. */
  table?: DataTableTable<TRecord>
}

/** The collection every data block mounts: the Tabela, Lista, Quadro, Galeria or Calendário of the collection pattern behind one toolbar, load state and footer. Projects the records it gets; it never fetches, sorts or pages them. */
export function DataCollection<TRecord extends RowData>({
  calendar,
  collapseEmptyGroups = true,
  collapsedGroupIds,
  collection,
  emptyGroupMessage,
  emptyMessage,
  footer,
  gallery,
  getGroupToggleLabel,
  getRowCanOpen,
  getRowOpenLabel,
  groupBy: groupByProp,
  kanban,
  label,
  listHeader,
  loadingMore,
  mode,
  onCollapsedGroupIdsChange,
  onEndReached,
  onGroupByChange,
  onOpen,
  renderGalleryRecord,
  renderKanbanRecord,
  renderListRecord,
  selectionActions,
  table,
}: Readonly<DataCollectionProps<TRecord>>) {
  const [groupBy, setGroupBy] = useControllable<string | null>(groupByProp, null, onGroupByChange)
  const activeGroupBy = useMemo(() => {
    if (mode === 'calendar' || mode === 'gallery') return null
    const known = collection.groupings.some(({ id }) => id === groupBy)
    if (mode === 'kanban') return known ? groupBy : (collection.groupings[0]?.id ?? null)
    return known ? groupBy : null
  }, [collection.groupings, groupBy, mode])
  const preferences = useMemo(() => ({ groupBy: activeGroupBy, layout: layoutOf[mode] }), [activeGroupBy, mode])

  const tableGrouping = useMemo(() => {
    const dimension = mode === 'table' ? collection.groupings.find(({ id }) => id === activeGroupBy) : undefined
    if (!dimension) return undefined
    const labelOf = new Map(dimension.options.map((option) => [option.id, option.label]))
    const idOf = new Map(dimension.options.map((option) => [option.label, `${dimension.id}:${option.id}`]))
    if (dimension.unassignedLabel) idOf.set(dimension.unassignedLabel, `${dimension.id}:unassigned`)
    const prefix = `${dimension.id}:`
    const labelOfId = new Map([...idOf].map(([group, id]) => [id, group]))
    const iconOf = new Map(dimension.options.map((option) => [option.label, option.icon]))
    return {
      getGroupIcon: (group: string) => iconOf.get(group),
      getRowGroup: (record: TRecord) => {
        const groupId = dimension.getGroupId(record)
        if (groupId === null) return dimension.unassignedLabel ?? null
        return labelOf.get(groupId) ?? groupId
      },
      toGroups: (ids: readonly string[]) =>
        ids.map((id) => labelOfId.get(id) ?? (id.startsWith(prefix) ? id.slice(prefix.length) : id)),
      toIds: (groups: readonly string[]) => groups.map((group) => idOf.get(group) ?? `${prefix}${group}`),
    }
  }, [activeGroupBy, collection.groupings, mode])

  return (
    <div
      className="flex min-h-0 min-w-0 flex-1 flex-col gap-3"
      data-group-by={activeGroupBy ?? undefined}
      data-mode={mode}
      data-slot="data-collection"
    >
      <CollectionProvider
        collection={collection}
        onPreferencesChange={(next, { reason }) => {
          if (reason === 'grouping') setGroupBy(next.groupBy)
        }}
        preferences={preferences}
      >
        <CollectionLayoutOutlet
          calendar={calendar}
          collection={collection}
          datatable={
            table
              ? {
                  'aria-label': label,
                  collapsedGroupIds:
                    tableGrouping && collapsedGroupIds ? tableGrouping.toGroups(collapsedGroupIds) : undefined,
                  emptyMessage,
                  getGroupIcon: tableGrouping?.getGroupIcon,
                  getGroupToggleLabel,
                  getRowCanOpen: getRowCanOpen ? (row) => getRowCanOpen(row.original) : undefined,
                  getRowGroup: tableGrouping?.getRowGroup,
                  getRowOpenLabel: getRowOpenLabel ? (row) => getRowOpenLabel(row.original) : undefined,
                  loadingMore,
                  onCollapsedGroupIdsChange:
                    tableGrouping && onCollapsedGroupIdsChange
                      ? (groups) => onCollapsedGroupIdsChange(tableGrouping.toIds(groups))
                      : undefined,
                  onEndReached,
                  onRowOpen: onOpen ? (row) => onOpen(row.original) : undefined,
                  selectionActions,
                  table,
                }
              : undefined
          }
          gallery={{ emptyMessage, ...gallery }}
          kanban={kanban}
          list={{
            collapseEmptyGroups,
            collapsedGroupIds,
            emptyGroupLabel: emptyGroupMessage ?? emptyMessage,
            emptyMessage,
            getGroupToggleLabel,
            header: listHeader,
            onCollapsedGroupIdsChange,
          }}
          renderGalleryRecord={renderGalleryRecord}
          renderKanbanRecord={renderKanbanRecord}
          renderListRecord={renderListRecord}
        />
        {footer}
      </CollectionProvider>
    </div>
  )
}
