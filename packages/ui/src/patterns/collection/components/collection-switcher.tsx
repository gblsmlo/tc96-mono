'use client'

import { useMemo } from 'react'
import {
  ViewSwitcher,
  type ViewSwitcherDefinition,
  type ViewSwitcherIconMap,
} from '../../collection-toolbar/view-switcher/components'
import { formatCollectionText, pluralCollectionText } from '../lib/resolve-collection-texts'
import {
  actionFromViewSwitcher,
  changeFromViewSwitcher,
  collectionSwitcherIds,
  collectionSwitcherValue,
} from '../lib/view-switcher-bridge'
import type { CollectionDefinition, CollectionTexts, CollectionTextsOf, CollectionViewIds } from '../types/definition'
import type { CollectionIcon } from '../types/parts'
import type { CollectionAction, CollectionChangeOf, CollectionState, CollectionStateOf } from '../types/state'

export interface CollectionSwitcherProps<D extends CollectionDefinition> {
  definition: D
  schema: ViewSwitcherDefinition
  state: CollectionStateOf<D>
  texts: CollectionTextsOf<D>
  icons: Readonly<Record<string, CollectionIcon | undefined>>
  locale: string
  counts: { readonly [K in CollectionViewIds<D> | 'all']?: number } | undefined
  savedViews:
    | readonly {
        readonly id: string
        readonly label: string
        readonly icon?: string
      }[]
    | undefined
  loading: boolean
  modified: boolean
  pending: boolean
  onChange: (change: CollectionChangeOf<D>) => void
  onAction: (action: CollectionAction<D>) => void
}

export function CollectionSwitcher<D extends CollectionDefinition>({
  counts,
  definition,
  icons,
  loading,
  locale,
  modified,
  onAction,
  onChange,
  pending,
  savedViews,
  schema,
  state,
  texts,
}: Readonly<CollectionSwitcherProps<D>>) {
  const resolved: CollectionTexts = texts
  const saved = definition.views?.saved === true
  const ids = collectionSwitcherIds

  const iconMap = icons as unknown as ViewSwitcherIconMap
  const runtimeViews = useMemo(
    () => ({
      [ids.savedGroup]: (savedViews ?? []).map((view) => ({
        icon: view.icon,
        id: `${ids.savedPrefix}${view.id}`,
        label: view.label,
      })),
    }),
    [ids.savedGroup, ids.savedPrefix, savedViews],
  )

  return (
    <ViewSwitcher
      counts={counts}
      formatCountLabel={(label, count) =>
        formatCollectionText(pluralCollectionText(resolved.viewCount, Number(count), locale), { count, label })
      }
      icons={iconMap}
      loading={saved && loading ? { [ids.savedGroup]: true } : undefined}
      locale={locale}
      modified={modified}
      onAction={saved ? (viewId, { action }) => onAction(actionFromViewSwitcher<D>(viewId, action)) : undefined}
      onCreate={saved ? () => onAction(actionFromViewSwitcher<D>(null, 'create')) : undefined}
      onValueChange={(next, { group }) => onChange(changeFromViewSwitcher(definition, next, group))}
      pending={pending}
      schema={schema}
      value={collectionSwitcherValue(state as unknown as CollectionState)}
      views={saved ? runtimeViews : undefined}
    />
  )
}
