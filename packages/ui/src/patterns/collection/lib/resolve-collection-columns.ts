import type { CollectionDefinition } from '../types/definition'

export const collectionRenderedLayouts = ['datatable'] as const

export type CollectionSkeleton = 'avatar' | 'badge' | 'control' | 'none' | 'text' | 'title'

export interface CollectionColumnDescription {
  readonly id: string
  readonly label: string
  readonly size: number | undefined
  readonly grow: boolean
  readonly align: 'end' | 'start' | undefined
  readonly sort: string | undefined
  readonly headerHidden: boolean
  readonly hideable: boolean
  readonly skeleton: CollectionSkeleton
  readonly icon: string | undefined
}

export function resolveCollectionColumns<const D extends CollectionDefinition>(
  definition: D,
): readonly CollectionColumnDescription[] {
  const input: CollectionDefinition = definition
  return input.columns.map((column) => ({
    id: column.id,
    label: input.labels.columns[column.id] ?? column.id,
    size: column.size,
    grow: column.grow === true,
    align: column.align,
    sort: column.sort,
    headerHidden: column.headerHidden === true,
    hideable: column.hideable === true,
    skeleton: column.loading ?? 'text',
    icon: column.icon,
  }))
}
