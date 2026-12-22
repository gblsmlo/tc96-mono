import type { CollectionDefinition, CollectionFilterValue } from '../types/definition'
import type { CollectionChange, CollectionChangeOf, CollectionState, CollectionStateOf } from '../types/state'
import { filterOptionIds } from './filter-option-ids'
import { initialCollectionState } from './initial-collection-state'
import { kanbanGroupBy } from './kanban-group-by'

type State = CollectionState
type Change = CollectionChange
type Filters = State['filters']

function sameList(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((item, index) => item === b[index])
}

function sameFilterValue(a: CollectionFilterValue | undefined, b: CollectionFilterValue | undefined): boolean {
  if (a === undefined || b === undefined) return a === b
  if (typeof a === 'string' || typeof b === 'string') return a === b
  return sameList(a, b)
}

function sameFilters(a: Filters, b: Filters): boolean {
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every((key) => sameFilterValue(a[key], b[key]))
}

function sameSort(a: State['sort'], b: State['sort']): boolean {
  if (a === null || b === null) return a === b
  return a.id === b.id && a.direction === b.direction
}

function sameState(a: State, b: State): boolean {
  return (
    a.layout === b.layout &&
    a.view === b.view &&
    a.savedViewId === b.savedViewId &&
    a.groupBy === b.groupBy &&
    a.page === b.page &&
    a.pageSize === b.pageSize &&
    a.density === b.density &&
    a.showSubRecords === b.showSubRecords &&
    sameSort(a.sort, b.sort) &&
    sameFilters(a.filters, b.filters) &&
    sameList(a.collapsedGroupIds, b.collapsedGroupIds) &&
    sameList(a.visibleColumns, b.visibleColumns) &&
    sameList(a.selectedIds, b.selectedIds) &&
    sameList(a.expandedIds, b.expandedIds)
  )
}

function settle(state: State, candidate: State, resetPage: boolean): State {
  if (sameState(state, candidate)) return state
  return resetPage ? { ...candidate, page: 1 } : candidate
}

function withFilter(filters: Filters, id: string, value: CollectionFilterValue | undefined): Filters {
  const next: Record<string, CollectionFilterValue | undefined> = {
    ...filters,
  }
  if (value === undefined) delete next[id]
  else next[id] = value
  return next
}

function normalizeFilterValue(value: CollectionFilterValue | null): CollectionFilterValue | undefined {
  if (value === null || value === '') return undefined
  if (typeof value === 'string') return value
  return value.length === 0 ? undefined : [...value]
}

function keepOffered(
  value: CollectionFilterValue | undefined,
  offered: readonly string[] | null,
): CollectionFilterValue | undefined {
  if (value === undefined || offered === null || offered.length === 0) {
    return value
  }
  if (typeof value === 'string') {
    return offered.includes(value) ? value : undefined
  }
  const kept = value.filter((id) => offered.includes(id))
  if (kept.length === value.length) return value
  return kept.length === 0 ? undefined : kept
}

function filterParent(options: unknown): string | null {
  if (typeof options !== 'object' || options === null || !('by' in options)) {
    return null
  }
  return typeof options.by === 'string' ? options.by : null
}

function dropUnofferedFilters(
  definition: CollectionDefinition,
  candidate: State,
  parentId: string,
  visited: Set<string> = new Set(),
): State {
  if (visited.has(parentId)) return candidate
  visited.add(parentId)

  let next = candidate
  for (const [id, filter] of Object.entries(definition.filters ?? {})) {
    if (filterParent(filter.options) !== parentId) continue
    const current = next.filters[id]
    const kept = keepOffered(current, filterOptionIds(definition, next, id))
    if (kept === current) continue
    next = { ...next, filters: withFilter(next.filters, id, kept) }
    next = dropUnofferedFilters(definition, next, id, visited)
  }
  return next
}

function reduce(definition: CollectionDefinition, state: State, change: Change): State {
  switch (change.type) {
    case 'layout':
      return settle(
        state,
        {
          ...state,
          layout: change.layout,
          groupBy: kanbanGroupBy(definition, change.layout, state.groupBy),
        },
        false,
      )
    case 'view':
      return settle(
        state,
        dropUnofferedFilters(definition, { ...state, view: change.view, savedViewId: null }, 'view'),
        true,
      )
    case 'savedView':
      if (change.savedViewId === state.savedViewId) return state
      return { ...state, savedViewId: change.savedViewId, page: 1 }
    case 'sort':
      if (sameSort(state.sort, change.sort)) return state
      return {
        ...state,
        sort: change.sort === null ? null : { ...change.sort },
        page: 1,
      }
    case 'filter': {
      const value = normalizeFilterValue(change.value)
      if (sameFilterValue(state.filters[change.filter], value)) return state
      return settle(
        state,
        dropUnofferedFilters(
          definition,
          {
            ...state,
            filters: withFilter(state.filters, change.filter, value),
          },
          change.filter,
        ),
        true,
      )
    }
    case 'clearFilters':
      if (Object.keys(state.filters).length === 0) return state
      return { ...state, filters: {}, page: 1 }
    case 'resetSettings': {
      const initial = initialCollectionState(definition) as unknown as State
      return settle(
        state,
        {
          ...state,
          sort: initial.sort,
          filters: initial.filters,
          groupBy: kanbanGroupBy(definition, state.layout, initial.groupBy),
          visibleColumns: initial.visibleColumns,
          pageSize: initial.pageSize,
          density: initial.density,
          showSubRecords: initial.showSubRecords,
          collapsedGroupIds: [],
        },
        true,
      )
    }
    case 'groupBy': {
      const groupBy = kanbanGroupBy(definition, state.layout, change.groupBy)
      if (groupBy === state.groupBy) return state
      return { ...state, groupBy, collapsedGroupIds: [], page: 1 }
    }
    case 'collapseGroup': {
      const collapsed = state.collapsedGroupIds.includes(change.groupId)
      if (collapsed === change.collapsed) return state
      return {
        ...state,
        collapsedGroupIds: change.collapsed
          ? [...state.collapsedGroupIds, change.groupId]
          : state.collapsedGroupIds.filter((id) => id !== change.groupId),
      }
    }
    case 'visibleColumns': {
      const requested = new Set<string>(change.visibleColumns)
      return settle(
        state,
        {
          ...state,
          visibleColumns: definition.columns.map((column) => column.id).filter((id) => requested.has(id)),
        },
        false,
      )
    }
    case 'select':
      return settle(state, { ...state, selectedIds: [...new Set(change.selectedIds)] }, false)
    case 'page': {
      const page = Number.isFinite(change.page) ? Math.max(1, Math.floor(change.page)) : state.page
      return page === state.page ? state : { ...state, page }
    }
    case 'pageSize':
      if (change.pageSize === state.pageSize || !definition.pageSizes?.includes(change.pageSize)) {
        return state
      }
      return { ...state, pageSize: change.pageSize, page: 1 }
    case 'density':
      return change.density === state.density ? state : { ...state, density: change.density }
    case 'expand': {
      const expanded = state.expandedIds.includes(change.id)
      if (expanded === change.expanded) return state
      return {
        ...state,
        expandedIds: change.expanded
          ? [...state.expandedIds, change.id]
          : state.expandedIds.filter((id) => id !== change.id),
      }
    }
    case 'showSubRecords':
      return change.showSubRecords === state.showSubRecords
        ? state
        : { ...state, showSubRecords: change.showSubRecords }
  }
}

const changesOnScreenRecords: ReadonlySet<Change['type']> = new Set([
  'clearFilters',
  'filter',
  'groupBy',
  'page',
  'pageSize',
  'resetSettings',
  'savedView',
  'sort',
  'view',
])

function reduceKeepingOnePageSelection(definition: CollectionDefinition, state: State, change: Change): State {
  const next = reduce(definition, state, change)
  if (next === state || !changesOnScreenRecords.has(change.type)) return next
  return next.selectedIds.length === 0 ? next : { ...next, selectedIds: [] }
}

export function nextCollectionState<const D extends CollectionDefinition>(
  definition: D,
  state: CollectionStateOf<D>,
  change: CollectionChangeOf<D>,
): CollectionStateOf<D> {
  return reduceKeepingOnePageSelection(
    definition,
    state as unknown as State,
    change as unknown as Change,
  ) as unknown as CollectionStateOf<D>
}
