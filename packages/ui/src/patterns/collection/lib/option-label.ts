import type {
  CollectionCatalogOption,
  CollectionCatalogsOf,
  CollectionDefinition,
  CollectionOptionsInput,
} from '../types/definition'

export type CollectionMemberKind = 'action' | 'filter' | 'grouping'

function optionsOf(
  input: CollectionDefinition,
  memberId: string,
  kind: CollectionMemberKind | undefined,
): readonly (CollectionOptionsInput | undefined)[] {
  const byKind = {
    action: input.actions?.[memberId]?.choices,
    filter: input.filters?.[memberId]?.options,
    grouping: input.groupings?.[memberId]?.options,
  }
  return kind === undefined ? [byKind.filter, byKind.grouping, byKind.action] : [byKind[kind]]
}

export function collectionOptionLabel<const D extends CollectionDefinition>(
  definition: D,
  memberId: string,
  optionId: string,
  catalogs?: CollectionCatalogsOf<D>,
  kind?: CollectionMemberKind,
): string {
  const input: CollectionDefinition = definition
  const catalogMap = catalogs as Readonly<Record<string, readonly CollectionCatalogOption[] | undefined>> | undefined

  for (const options of optionsOf(input, memberId, kind)) {
    if (typeof options !== 'string') continue
    const match = catalogMap?.[options]?.find((option) => option.id === optionId)
    if (match !== undefined) return match.label
  }
  return input.labels.options?.[memberId]?.[optionId] ?? optionId
}
