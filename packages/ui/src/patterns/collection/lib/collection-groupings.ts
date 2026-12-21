import { createElement } from 'react'
import type { CollectionGroupingDimension } from '../types/collection'
import type { CollectionCatalogsOf, CollectionDefinition } from '../types/definition'
import type { CollectionIcon } from '../types/parts'
import { collectionGroupLabels } from './group-labels'
import { formatCollectionText } from './resolve-collection-texts'

export function collectionGroupings<const D extends CollectionDefinition, TRecord extends object>(
  definition: D,
  catalogs: CollectionCatalogsOf<D> | undefined,
  noGroupValue: string,
  locale: string,
  icons: Readonly<Record<string, CollectionIcon | undefined>> = {},
): CollectionGroupingDimension<TRecord>[] {
  const input: CollectionDefinition = definition
  return Object.entries(input.groupings ?? {}).map(([id, { field }]) => {
    const labels = collectionGroupLabels(definition, id, catalogs)
    const label = input.labels.groupings?.[id] ?? id
    return {
      getGroupId: (record) => {
        const value = (record as Readonly<Record<string, unknown>>)[field]
        return value == null ? null : String(value)
      },
      id,
      label,
      options: labels.optionIds.map((optionId) => {
        const iconKey = labels.iconOf(optionId)
        const Icon = iconKey === undefined ? undefined : icons[iconKey]
        return {
          ...(Icon === undefined ? {} : { icon: createElement(Icon, { 'aria-hidden': true } as never) }),
          id: optionId,
          label: labels.labelOf(optionId),
        }
      }),
      unassignedLabel: formatCollectionText(noGroupValue, {
        grouping: label.toLocaleLowerCase(locale),
      }),
    }
  })
}
