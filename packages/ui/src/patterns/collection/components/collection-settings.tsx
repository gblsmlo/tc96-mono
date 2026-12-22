'use client'

import { useMemo } from 'react'
import type {
  ViewSettingsSchema,
  ViewSettingsSchemaOption,
  ViewSettingsValue,
} from '../../collection-toolbar/view-settings/components'
import { ViewSettingsMenu } from '../../collection-toolbar/view-settings/components'
import type { ViewSettingsIconMap } from '../../collection-toolbar/view-settings/components/view-settings-icons'
import { filterOptionIds } from '../lib/filter-option-ids'
import { initialCollectionState } from '../lib/initial-collection-state'
import { collectionOptionLabel } from '../lib/option-label'
import { collectionSettingsIds } from '../lib/resolve-collection-settings'
import { formatCollectionText } from '../lib/resolve-collection-texts'
import { changeFromViewSettings, collectionSettingsValue } from '../lib/view-settings-bridge'
import type {
  CollectionCatalogsLoadingOf,
  CollectionDefinition,
  CollectionTexts,
  CollectionTextsOf,
} from '../types/definition'
import type { CollectionCatalogOption, CollectionCatalogsOf, CollectionIcon } from '../types/parts'
import type { CollectionAction, CollectionChangeOf, CollectionState, CollectionStateOf } from '../types/state'

type SettingsSchema = ViewSettingsSchema
type SettingsValue = ViewSettingsValue<SettingsSchema>
type RuntimeOptions = Record<string, readonly ViewSettingsSchemaOption[]>
type CatalogMap = Readonly<Record<string, readonly CollectionCatalogOption[] | undefined>>

export interface CollectionSettingsProps<D extends CollectionDefinition> {
  definition: D
  schema: SettingsSchema
  state: CollectionStateOf<D>
  texts: CollectionTextsOf<D>
  icons: Readonly<Record<string, CollectionIcon | undefined>>
  catalogs: CollectionCatalogsOf<D> | undefined
  catalogsLoading: CollectionCatalogsLoadingOf<D> | undefined
  savePreference: boolean
  onChange: (change: CollectionChangeOf<D>) => void
  onAction: (action: CollectionAction<D>) => void
}

function runtimeFilterOptions<D extends CollectionDefinition>(
  definition: D,
  state: CollectionState,
  catalogs: CollectionCatalogsOf<D> | undefined,
): RuntimeOptions {
  const options: RuntimeOptions = {}
  for (const [filterId, filter] of Object.entries(definition.filters ?? {})) {
    const declared = filter.options
    const literal = Array.isArray(declared)
    if (literal) continue
    const ids = filterOptionIds(definition, state, filterId, catalogs) ?? []
    const catalog = typeof declared === 'string' ? (catalogs as CatalogMap | undefined)?.[declared] : undefined
    options[`${collectionSettingsIds.filterPrefix}${filterId}`] = ids.map((id) => ({
      icon: catalog?.find((option) => option.id === id)?.icon,
      label: collectionOptionLabel(definition, filterId, id, catalogs, 'filter'),
      value: id,
    }))
  }
  return options
}

function loadingFilters<D extends CollectionDefinition>(
  definition: D,
  catalogsLoading: CollectionCatalogsLoadingOf<D> | undefined,
): Record<string, boolean> | undefined {
  if (catalogsLoading === undefined) return undefined
  const loading = catalogsLoading as Readonly<Record<string, boolean>>
  const items: Record<string, boolean> = {}
  for (const [filterId, filter] of Object.entries(definition.filters ?? {})) {
    if (typeof filter.options === 'string' && loading[filter.options] === true) {
      items[`${collectionSettingsIds.filterPrefix}${filterId}`] = true
    }
  }
  return Object.keys(items).length === 0 ? undefined : items
}

export function CollectionSettings<D extends CollectionDefinition>({
  catalogs,
  catalogsLoading,
  definition,
  icons,
  onAction,
  onChange,
  savePreference,
  schema,
  state,
  texts,
}: Readonly<CollectionSettingsProps<D>>) {
  const resolved: CollectionTexts = texts
  const current = state as unknown as CollectionState
  const options = useMemo(() => runtimeFilterOptions(definition, current, catalogs), [catalogs, current, definition])
  const defaultPageSize = useMemo(
    () => (initialCollectionState(definition) as unknown as CollectionState).pageSize,
    [definition],
  )

  return (
    <ViewSettingsMenu
      formatTriggerLabel={(label, count) => formatCollectionText(resolved.filterCount, { count, label })}
      icons={icons as unknown as ViewSettingsIconMap}
      loading={loadingFilters(definition, catalogsLoading)}
      modifiedOutside={current.pageSize !== defaultPageSize}
      onSavePreference={savePreference ? () => onAction({ state, type: 'savePreference' }) : undefined}
      onValueChange={(next, details) => {
        const change = changeFromViewSettings(definition, state, next, details)
        if (change !== null) onChange(change)
      }}
      options={options}
      schema={schema}
      value={collectionSettingsValue(definition, state) as unknown as SettingsValue}
    />
  )
}
