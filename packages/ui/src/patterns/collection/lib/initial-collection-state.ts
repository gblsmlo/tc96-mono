import type { CollectionDefaultsInput, CollectionDefinition, CollectionLayoutsInput } from '../types/definition'
import type { CollectionState, CollectionStateOf } from '../types/state'

function defaultView(definition: CollectionDefinition): string | null {
  const views = definition.views
  if (views === undefined || views.all) return null
  return views.items?.[0] ?? null
}

export function initialCollectionState<const D extends CollectionDefinition>(definition: D): CollectionStateOf<D> {
  const defaults: CollectionDefaultsInput = definition.defaults ?? {}
  const layout = defaults.layout ?? (Object.keys(definition.layouts)[0] as keyof CollectionLayoutsInput)
  const kanban = definition.layouts.kanban
  const groupBy = defaults.groupBy ?? (layout === 'kanban' && kanban !== undefined ? kanban.groupBy : null)

  const state: CollectionState = {
    layout,
    view: defaults.view !== undefined ? defaults.view : defaultView(definition),
    savedViewId: null,
    sort: defaults.sort ? { ...defaults.sort } : null,
    filters: { ...defaults.filters },
    groupBy,
    collapsedGroupIds: [],
    visibleColumns: defaults.visibleColumns
      ? [...defaults.visibleColumns]
      : definition.columns.map((column) => column.id),
    selectedIds: [],
    page: 1,
    pageSize: defaults.pageSize ?? definition.pageSizes?.[0] ?? null,
    density: defaults.density ?? 'medium',
    expandedIds: [],
    showSubRecords: defaults.showSubRecords ?? true,
  }
  return state as unknown as CollectionStateOf<D>
}
