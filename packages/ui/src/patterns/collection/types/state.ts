import type {
  CollectionActionIds,
  CollectionAddedActionIds,
  CollectionColumnIds,
  CollectionDensity,
  CollectionEditFields,
  CollectionEventsOf,
  CollectionFilterIds,
  CollectionFilterValue,
  CollectionGroupIds,
  CollectionLayoutIds,
  CollectionLayoutsInput,
  CollectionPageSizes,
  CollectionRecordOf,
  CollectionSortDirection,
  CollectionSortIds,
  CollectionSubRecordsCompletedField,
  CollectionViewIds,
} from './definition'

export interface CollectionIds {
  action: string
  column: string
  filter: string
  group: string
  layout: keyof CollectionLayoutsInput
  pageSize: number | null
  sort: string
  view: string
}

export interface CollectionIdsOf<D> {
  action: CollectionActionIds<D>
  column: CollectionColumnIds<D>
  filter: CollectionFilterIds<D>
  group: CollectionGroupIds<D>
  layout: CollectionLayoutIds<D>
  pageSize: [CollectionPageSizes<D>] extends [never] ? null : CollectionPageSizes<D>
  sort: CollectionSortIds<D>
  view: CollectionViewIds<D>
}

export interface CollectionState<TIds extends CollectionIds = CollectionIds> {
  layout: TIds['layout']
  view: TIds['view'] | null
  savedViewId: string | null
  sort: { id: TIds['sort']; direction: CollectionSortDirection } | null
  filters: { readonly [K in TIds['filter']]?: CollectionFilterValue }
  groupBy: TIds['group'] | null
  collapsedGroupIds: readonly string[]
  visibleColumns: readonly TIds['column'][]
  selectedIds: readonly string[]
  page: number
  pageSize: TIds['pageSize']
  density: CollectionDensity
  expandedIds: readonly string[]
  showSubRecords: boolean
}

export type CollectionDefaultsOf<TIds extends CollectionIds = CollectionIds> = Partial<
  Omit<CollectionState<TIds>, 'collapsedGroupIds' | 'expandedIds' | 'page' | 'selectedIds'>
>

export type CollectionChange<TIds extends CollectionIds = CollectionIds> =
  | { type: 'layout'; layout: TIds['layout'] }
  | { type: 'view'; view: TIds['view'] | null }
  | { type: 'savedView'; savedViewId: string | null }
  | { type: 'sort'; sort: CollectionState<TIds>['sort'] }
  | {
      type: 'filter'
      filter: TIds['filter']
      value: CollectionFilterValue | null
    }
  | { type: 'clearFilters' }
  | { type: 'resetSettings' }
  | { type: 'groupBy'; groupBy: TIds['group'] | null }
  | { type: 'collapseGroup'; groupId: string; collapsed: boolean }
  | { type: 'visibleColumns'; visibleColumns: readonly TIds['column'][] }
  | { type: 'select'; selectedIds: readonly string[]; cause?: 'action' }
  | { type: 'page'; page: number }
  | (TIds['pageSize'] extends null ? never : { type: 'pageSize'; pageSize: Exclude<TIds['pageSize'], null> })
  | { type: 'density'; density: CollectionDensity }
  | { type: 'expand'; id: string; expanded: boolean }
  | { type: 'showSubRecords'; showSubRecords: boolean }

export type CollectionRecordAction<D> =
  | { type: 'open'; id: string }
  | {
      [K in CollectionEditFields<D> | CollectionSubRecordsCompletedField<D>]: {
        type: 'edit'
        id: string
        field: K
        value: CollectionRecordOf<D>[K]
      }
    }[CollectionEditFields<D> | CollectionSubRecordsCompletedField<D>]
  | {
      [K in keyof CollectionEventsOf<D> & string]: {
        type: 'event'
        event: K
        payload: CollectionEventsOf<D>[K]
      }
    }[keyof CollectionEventsOf<D> & string]

export type CollectionAction<D> =
  | CollectionRecordAction<D>
  | {
      type: 'run'
      action: Exclude<CollectionActionIds<D>, CollectionAddedActionIds<D>>
      ids: readonly string[]
      choice?: string
    }
  | { type: 'create'; option?: string }
  | (D extends { readonly record: { readonly subRecords: object } }
      ? {
          type: 'createSubRecord'
          parentId: string
          title: string
          description?: string
          completed?: boolean
          values?: Partial<CollectionRecordOf<D>>
        }
      : never)
  | {
      type: 'move'
      id: string
      groupBy: CollectionGroupIds<D>
      to: string | null
    }
  | {
      type: 'savedView'
      operation: 'create' | 'delete' | 'duplicate' | 'rename' | 'update'
      savedViewId: string | null
    }
  | { type: 'savePreference'; state: CollectionStateOf<D> }
  | { type: 'retry' }
  | (D extends { readonly reorder: true }
      ? {
          type: 'reorder'
          id: string
          fromIndex: number
          toIndex: number
          overId: string
        }
      : never)

export type CollectionStateOf<D> = CollectionState<CollectionIdsOf<D>>
export type CollectionChangeOf<D> = CollectionChange<CollectionIdsOf<D>>
