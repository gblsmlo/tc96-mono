import type { RowData } from '@tanstack/react-table'
import { type ComponentType, lazy, type ReactNode, Suspense, useCallback, useDeferredValue, useMemo } from 'react'
import type { CalendarViewProps } from '../../calendar/composition/calendar-view/calendar-view'
import type { DataGridProps } from '../../data-grid/components/data-grid'
import type { DataTableProps } from '../../data-table/data-table'
import type { GalleryViewProps } from '../../gallery/components/gallery-view'
import type { KanbanViewProps } from '../../kanban/composition/kanban-view/kanban-view'
import type { KanbanCardMove, KanbanColumnData } from '../../kanban/types'
import type { ListViewProps } from '../../list-view/components/list-view'
import { projectCollection } from '../shared/lib/project-collection'
import { useCollectionPreferences } from '../store/collection-provider'
import type { CollectionDefinition, CollectionGroup, CollectionRecordChange } from '../types/collection'

// `lazy` drops the generic signature of a layout, so the cast restores it for JSX.
function lazyLayout<TComponent>(load: () => Promise<TComponent>): TComponent {
  return lazy(async () => ({
    default: (await load()) as unknown as ComponentType,
  })) as unknown as TComponent
}

const CalendarView = lazyLayout(() =>
  import('../../calendar/composition/calendar-view/calendar-view').then((module) => module.CalendarView),
)
const DataGrid = lazyLayout(() => import('../../data-grid/components/data-grid').then((module) => module.DataGrid))
const DataTable = lazyLayout(() => import('../../data-table/data-table').then((module) => module.DataTable))
const GalleryView = lazyLayout(() =>
  import('../../gallery/components/gallery-view').then((module) => module.GalleryView),
)
const KanbanView = lazyLayout(() =>
  import('../../kanban/composition/kanban-view/kanban-view').then((module) => module.KanbanView),
)
const ListView = lazyLayout(() => import('../../list-view/components/list-view').then((module) => module.ListView))

export type CollectionCalendarViewProps<TRecord> = Omit<CalendarViewProps<TRecord>, 'collection'>

export type CollectionDataGridViewProps<TRecord extends RowData> = DataGridProps<TRecord>

export type CollectionDataTableViewProps<TRecord extends RowData> = DataTableProps<TRecord>

export type CollectionGalleryViewProps<TRecord> = Omit<GalleryViewProps<TRecord>, 'collection' | 'renderRecord'>

export interface CollectionKanbanCardMove<TRecord> extends KanbanCardMove<TRecord> {
  sourceGroup: CollectionGroup<TRecord>
  targetGroup: CollectionGroup<TRecord>
}

export type CollectionKanbanColumnState = Pick<KanbanColumnData, 'color'>

export interface CollectionKanbanViewProps<TRecord> extends Omit<
  KanbanViewProps<TRecord>,
  'columns' | 'getKey' | 'onRecordMove' | 'renderRecord'
> {
  getColumnState?: (group: CollectionGroup<TRecord>) => CollectionKanbanColumnState | undefined
  onRecordMove?: (move: CollectionKanbanCardMove<TRecord>) => boolean | Promise<boolean>
}

export type CollectionListViewProps<TRecord> = Omit<ListViewProps<TRecord>, 'collection' | 'grouping' | 'renderRecord'>

export interface CollectionLayoutOutletProps<TRecord extends RowData> {
  /** The prepared records and groupings the active layout renders. */
  collection: CollectionDefinition<TRecord>
  /** Groups already projected by the consumer; when omitted they come from the active grouping. */
  groups?: readonly CollectionGroup<TRecord>[]
  /** Obrigatória quando o layout é `calendar`: agenda, modo e fuso são do consumer. */
  calendar?: CollectionCalendarViewProps<TRecord>
  /** Props of the data grid layout, including its table instance. */
  datagrid?: CollectionDataGridViewProps<TRecord>
  /** Props of the data table layout, including its table instance. */
  datatable?: CollectionDataTableViewProps<TRecord>
  /** Shown while the code of the active layout loads. */
  fallback?: ReactNode
  /** Props of the gallery layout. */
  gallery?: CollectionGalleryViewProps<TRecord>
  /** Props of the kanban layout, such as column state and the card move handler. */
  kanban?: CollectionKanbanViewProps<TRecord>
  /** Props of the list layout. */
  list?: CollectionListViewProps<TRecord>
  /** Shows the loading state in whichever layout is active. */
  loading?: boolean
  /** Called when a layout edits or moves a record. Return `false` to refuse the change. */
  onRecordChange?: (change: CollectionRecordChange<TRecord>) => boolean | Promise<boolean>
  /** Renders one record in the gallery layout. */
  renderGalleryRecord?: (record: TRecord) => ReactNode
  /** Renders one card in the kanban layout. */
  renderKanbanRecord?: (record: TRecord) => ReactNode
  /** Renders one row in the list layout. */
  renderListRecord?: (record: TRecord) => ReactNode
}

/** Mounts the layout the user picked in the collection preferences. Each layout loads on demand and receives only its own props. */
export function CollectionLayoutOutlet<TRecord extends RowData>({
  fallback = null,
  ...props
}: CollectionLayoutOutletProps<TRecord>) {
  return (
    <Suspense fallback={fallback}>
      <CollectionLayout {...props} />
    </Suspense>
  )
}

function CollectionLayout<TRecord extends RowData>({
  collection,
  groups,
  calendar,
  datagrid,
  datatable,
  gallery,
  kanban,
  list,
  loading,
  onRecordChange,
  renderGalleryRecord,
  renderKanbanRecord,
  renderListRecord,
}: Omit<CollectionLayoutOutletProps<TRecord>, 'fallback'>) {
  const { preferences: currentPreferences } = useCollectionPreferences()
  // Deferred so a layout switch keeps the current layout on screen while the next one loads.
  const preferences = useDeferredValue(currentPreferences)
  const canRenderKanban = Boolean(renderKanbanRecord)
  const kanbanGroups = useMemo(
    () =>
      preferences.layout === 'kanban' && canRenderKanban
        ? (groups ?? projectCollection(collection, preferences.groupBy))
        : [],
    [canRenderKanban, collection, groups, preferences.groupBy, preferences.layout],
  )
  const { getColumnState, onRecordMove: onCollectionRecordMove, ...kanbanProps } = kanban ?? {}
  const columns = useMemo<KanbanColumnData<TRecord>[]>(
    () =>
      kanbanGroups.map((group) => {
        const state = getColumnState?.(group)

        return {
          cards: [...group.records],
          count: group.count,
          id: group.id,
          title: group.label,
          ...(state?.color === undefined ? {} : { color: state.color }),
          ...(group.icon === undefined ? {} : { icon: group.icon }),
        }
      }),
    [getColumnState, kanbanGroups],
  )
  const canWriteGroup = Boolean(
    onRecordChange && collection.groupings.find(({ id }) => id === preferences.groupBy)?.setGroupId,
  )
  const onRecordMove = useCallback(
    (move: KanbanCardMove<TRecord>) => {
      const sourceGroup = kanbanGroups.find((group) => group.id === move.sourceColumnId)
      const targetGroup = kanbanGroups.find((group) => group.id === move.targetColumnId)

      if (!sourceGroup || !targetGroup) return false
      if (onCollectionRecordMove) return onCollectionRecordMove({ ...move, sourceGroup, targetGroup })

      const setGroupId = collection.groupings.find(({ id }) => id === targetGroup.grouping)?.setGroupId

      if (!onRecordChange || !setGroupId || sourceGroup.id === targetGroup.id) return false

      return onRecordChange({
        grouping: targetGroup.grouping,
        record: setGroupId(move.card, targetGroup.value),
        previousRecord: move.card,
        reason: 'grouping',
      })
    },
    [collection.groupings, kanbanGroups, onCollectionRecordMove, onRecordChange],
  )

  if (preferences.layout === 'datagrid') {
    if (!datagrid) {
      throw new Error('CollectionLayoutOutlet: o layout "datagrid" exige a prop `datagrid`.')
    }

    return <DataGrid {...datagrid} loading={datagrid.loading ?? loading} />
  }

  if (preferences.layout === 'datatable') {
    if (!datatable) {
      throw new Error('CollectionLayoutOutlet: o layout "datatable" exige a prop `datatable`.')
    }

    return <DataTable {...datatable} loading={datatable.loading ?? loading} />
  }

  if (preferences.layout === 'calendar') {
    if (!calendar) {
      throw new Error('CollectionLayoutOutlet: o layout "calendar" exige a prop `calendar`.')
    }

    return <CalendarView collection={collection} {...calendar} loading={calendar.loading ?? loading} />
  }

  if (preferences.layout === 'gallery') {
    if (!renderGalleryRecord) {
      throw new Error('CollectionLayoutOutlet: o layout "gallery" exige a prop `renderGalleryRecord`.')
    }

    return (
      <GalleryView
        collection={collection}
        renderRecord={renderGalleryRecord}
        {...gallery}
        loading={gallery?.loading ?? loading}
      />
    )
  }

  if (preferences.layout === 'list') {
    if (!renderListRecord) {
      throw new Error('CollectionLayoutOutlet: o layout "list" exige a prop `renderListRecord`.')
    }

    return (
      <ListView
        collection={collection}
        grouping={preferences.groupBy}
        renderRecord={renderListRecord}
        {...list}
        groups={groups ?? list?.groups}
        loading={list?.loading ?? loading}
      />
    )
  }

  if (!renderKanbanRecord) {
    throw new Error('CollectionLayoutOutlet: o layout "kanban" exige a prop `renderKanbanRecord`.')
  }

  return (
    <KanbanView
      columns={columns}
      getRecordLabel={collection.getLabel}
      getKey={collection.getKey}
      renderRecord={renderKanbanRecord}
      {...kanbanProps}
      loading={kanbanProps.loading ?? loading}
      {...(onCollectionRecordMove || canWriteGroup ? { onRecordMove } : {})}
    />
  )
}
