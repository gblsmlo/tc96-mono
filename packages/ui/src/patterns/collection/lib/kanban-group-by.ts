import type { CollectionDefinition } from '../types/definition'
import type { CollectionState } from '../types/state'

export function kanbanGroupBy(
  definition: CollectionDefinition,
  layout: CollectionState['layout'],
  groupBy: CollectionState['groupBy'],
): CollectionState['groupBy'] {
  const kanban = definition.layouts.kanban
  return layout === 'kanban' && groupBy === null && kanban !== undefined ? kanban.groupBy : groupBy
}
