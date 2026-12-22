import type { CollectionDefinition, CollectionSortDirection } from '../types/definition'
import type { CollectionState } from '../types/state'

type Sort = NonNullable<CollectionState['sort']>

export function pickedCollectionSort(definition: CollectionDefinition, id: string): Sort {
  const defaultSort = definition.defaults?.sort
  return {
    id,
    direction: defaultSort?.id === id ? defaultSort.direction : 'asc',
  }
}

const flipped: Readonly<Record<CollectionSortDirection, CollectionSortDirection>> = { asc: 'desc', desc: 'asc' }

export function headerSortChange(
  definition: CollectionDefinition,
  current: CollectionState['sort'],
  id: string,
): { readonly type: 'sort'; readonly sort: Sort } {
  return {
    type: 'sort',
    sort:
      current?.id === id && definition.sortDirection !== false
        ? { id, direction: flipped[current.direction] }
        : pickedCollectionSort(definition, id),
  }
}
