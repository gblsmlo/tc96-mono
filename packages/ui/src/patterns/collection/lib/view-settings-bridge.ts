import type { JsonValue } from '../../collection-toolbar/view-settings/lib/view-settings-schema'
import type { CollectionDefinition, CollectionFilterValue, CollectionLayoutsInput } from '../types/definition'
import type { CollectionChange, CollectionChangeOf, CollectionState, CollectionStateOf } from '../types/state'
import { pickedCollectionSort } from './header-sort'
import { kanbanGroupBy } from './kanban-group-by'
import {
  collectionDensities,
  collectionLayoutModes,
  collectionSettingsIds,
  offersGroupBy,
  offersSortDirection,
  withLayoutModes,
} from './resolve-collection-settings'

function filterValueList(value: CollectionFilterValue | undefined): readonly string[] {
  if (value === undefined) return []
  return typeof value === 'string' ? [value] : value
}

function stringList(value: unknown): readonly string[] {
  return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : []
}

function hideableColumnIds(definition: CollectionDefinition): readonly string[] {
  return definition.columns.filter((column) => column.hideable).map((column) => column.id)
}

export function collectionSettingsValue<const D extends CollectionDefinition>(
  definition: D,
  state: CollectionStateOf<D>,
): Readonly<Record<string, JsonValue>> {
  const input: CollectionDefinition = definition
  const current = state as unknown as CollectionState
  const value: Record<string, JsonValue> = {}

  const sorts = input.sorts ?? []
  if (sorts.length > 0) {
    value[collectionSettingsIds.sort] = current.sort?.id ?? input.defaults?.sort?.id ?? sorts[0] ?? ''
    if (offersSortDirection(input)) {
      value[collectionSettingsIds.sortDirection] = (current.sort ?? input.defaults?.sort)?.direction === 'desc'
    }
  }
  if (offersGroupBy(input)) {
    value[collectionSettingsIds.groupBy] = kanbanGroupBy(input, current.layout, current.groupBy)
  }
  if (input.density) {
    value[collectionSettingsIds.density] = current.density
  }
  if (input.record.subRecords?.hideable) {
    value[collectionSettingsIds.subRecords] = current.showSubRecords
  }
  for (const [id, filter] of Object.entries(input.filters ?? {})) {
    const list = filterValueList(current.filters[id])
    value[`${collectionSettingsIds.filterPrefix}${id}`] = filter.multiple ? [...list] : (list[0] ?? null)
  }
  const hideable = hideableColumnIds(input)
  if (hideable.length > 0) {
    value[collectionSettingsIds.columns] = current.visibleColumns.filter((id) => hideable.includes(id))
  }
  return withLayoutModes(collectionLayoutModes(input), current.layout, value)
}

export interface CollectionSettingsDetails {
  readonly reason: 'clear' | 'item' | 'mode' | 'reset' | 'showAll'
  readonly id?: string
}

function visibleColumnsChange(
  definition: CollectionDefinition,
  state: CollectionState,
  next: Readonly<Record<string, unknown>>,
): CollectionChange {
  const hideable = hideableColumnIds(definition)
  const fixed = state.visibleColumns.filter((id) => !hideable.includes(id))
  return {
    type: 'visibleColumns',
    visibleColumns: [...new Set([...fixed, ...stringList(next[collectionSettingsIds.columns])])],
  }
}

function sortChange(
  definition: CollectionDefinition,
  next: Readonly<Record<string, unknown>>,
): CollectionChange | null {
  const id = next[collectionSettingsIds.sort]
  if (typeof id !== 'string') return null
  return { type: 'sort', sort: pickedCollectionSort(definition, id) }
}

function sortDirectionChange(
  definition: CollectionDefinition,
  state: CollectionState,
  next: Readonly<Record<string, unknown>>,
): CollectionChange | null {
  const id = state.sort?.id ?? definition.defaults?.sort?.id ?? definition.sorts?.[0]
  if (id === undefined) return null
  return {
    type: 'sort',
    sort: {
      id,
      direction: next[collectionSettingsIds.sortDirection] === true ? 'desc' : 'asc',
    },
  }
}

function filterChange(
  definition: CollectionDefinition,
  next: Readonly<Record<string, unknown>>,
  itemId: string,
): CollectionChange | null {
  const filter = itemId.slice(collectionSettingsIds.filterPrefix.length)
  const spec = definition.filters?.[filter]
  if (spec === undefined) return null

  if (spec.multiple) {
    const chosen = stringList(next[itemId])
    return {
      type: 'filter',
      filter,
      value: chosen.length === 0 ? null : chosen,
    }
  }
  const picked = next[itemId]
  return {
    type: 'filter',
    filter,
    value: typeof picked === 'string' ? picked : null,
  }
}

function itemChange(
  definition: CollectionDefinition,
  state: CollectionState,
  next: Readonly<Record<string, unknown>>,
  itemId: string,
): CollectionChange | null {
  const { columns, density, filterPrefix, groupBy, sort, sortDirection, subRecords } = collectionSettingsIds
  if (itemId === sort) return sortChange(definition, next)
  if (itemId === sortDirection) {
    return sortDirectionChange(definition, state, next)
  }
  if (itemId === groupBy) {
    const group = next[groupBy]
    return {
      type: 'groupBy',
      groupBy: typeof group === 'string' ? group : null,
    }
  }
  if (itemId === columns) return visibleColumnsChange(definition, state, next)
  if (itemId === density) {
    const picked = collectionDensities.find((value) => value === next[density])
    return picked === undefined ? null : { type: 'density', density: picked }
  }
  if (itemId === subRecords) {
    return { type: 'showSubRecords', showSubRecords: next[subRecords] === true }
  }
  if (itemId.startsWith(filterPrefix)) {
    return filterChange(definition, next, itemId)
  }
  return null
}

export function changeFromViewSettings<const D extends CollectionDefinition>(
  definition: D,
  state: CollectionStateOf<D>,
  next: Readonly<Record<string, unknown>>,
  details: CollectionSettingsDetails,
): CollectionChangeOf<D> | null {
  const input: CollectionDefinition = definition
  const current = state as unknown as CollectionState
  const modes: readonly string[] = collectionLayoutModes(input)
  const layout = modes.includes(next.mode as string) ? (next.mode as keyof CollectionLayoutsInput) : null
  const values =
    layout === null ? next : ((next.layouts as Readonly<Record<string, Record<string, unknown>>>)[layout] ?? {})
  let change: CollectionChange | null = null
  switch (details.reason) {
    case 'clear':
      change = { type: 'clearFilters' }
      break
    case 'reset':
      change = { type: 'resetSettings' }
      break
    case 'showAll':
      change = visibleColumnsChange(input, current, values)
      break
    case 'item':
      change = details.id === undefined ? null : itemChange(input, current, values, details.id)
      break
    case 'mode':
      change = layout === null ? null : { type: 'layout', layout }
      break
  }
  return change as unknown as CollectionChangeOf<D> | null
}
