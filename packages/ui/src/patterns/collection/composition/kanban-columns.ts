import type { KanbanColumnData } from '../../kanban/types'
import type { CollectionGroup } from '../types/collection'

export type KanbanColumnStateGetter<TRecord> = (
  group: CollectionGroup<TRecord>,
) => Pick<KanbanColumnData, 'color'> | undefined

export function createKanbanColumns<TRecord>(
  groups: readonly CollectionGroup<TRecord>[],
  getColumnState?: KanbanColumnStateGetter<TRecord>,
): KanbanColumnData<TRecord>[] {
  return groups.map((group) => {
    const state = getColumnState?.(group)

    return {
      cards: [...group.records],
      count: group.count,
      id: group.id,
      title: group.label,
      ...(state?.color === undefined ? {} : { color: state.color }),
      ...(group.icon === undefined ? {} : { icon: group.icon }),
    }
  })
}
