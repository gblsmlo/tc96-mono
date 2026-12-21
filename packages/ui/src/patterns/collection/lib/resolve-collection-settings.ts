import type {
  JsonValue,
  ViewSettingsDefinition,
  ViewSettingsFieldDefinition,
  ViewSettingsItem,
  ViewSettingsLayoutOverrideShape,
  ViewSettingsSchema,
  ViewSettingsSection,
} from '../../collection-toolbar/view-settings/lib/view-settings-schema'
import { defineViewSettings } from '../../collection-toolbar/view-settings/lib/view-settings-schema'
import type {
  CollectionDefinition,
  CollectionDensity,
  CollectionFilterValue,
  CollectionLayoutsInput,
  CollectionTexts,
  CollectionTextsOf,
} from '../types/definition'
import type { CollectionState } from '../types/state'
import { initialCollectionState } from './initial-collection-state'
import { collectionOptionLabel } from './option-label'

export const collectionSettingsIds = {
  columns: 'columns',
  density: 'density',
  groupBy: 'groupBy',
  sort: 'sort',
  sortDirection: 'sortDirection',
  subRecords: 'subRecords',
  filterPrefix: 'filter:',
} as const

type Layout = keyof CollectionLayoutsInput

const drawnLayouts: Readonly<
  Record<
    Layout,
    {
      readonly icon: string
      readonly groups: boolean
      readonly sorts: boolean
      readonly density: boolean
      readonly subRecords: boolean
    }
  >
> = {
  calendar: {
    density: false,
    groups: false,
    icon: 'calendar',
    sorts: false,
    subRecords: false,
  },
  datagrid: {
    density: true,
    groups: true,
    icon: 'grid',
    sorts: true,
    subRecords: true,
  },
  datatable: {
    density: true,
    groups: true,
    icon: 'table',
    sorts: true,
    subRecords: true,
  },
  gallery: {
    density: false,
    groups: false,
    icon: 'gallery',
    sorts: true,
    subRecords: false,
  },
  kanban: {
    density: false,
    groups: true,
    icon: 'kanban',
    sorts: true,
    subRecords: true,
  },
  list: {
    density: false,
    groups: true,
    icon: 'list',
    sorts: true,
    subRecords: true,
  },
}

export const collectionDensities: readonly CollectionDensity[] = ['compact', 'medium', 'comfortable']

export function collectionLayoutModes(definition: CollectionDefinition): readonly Layout[] {
  const declared = Object.keys(definition.layouts) as Layout[]
  return declared.length > 1 ? declared : []
}

export function withLayoutModes(
  modes: readonly Layout[],
  layout: Layout,
  value: Record<string, JsonValue>,
): Record<string, JsonValue> {
  if (modes.length === 0) return value
  return {
    mode: modes.includes(layout) ? layout : (modes[0] as Layout),
    layouts: Object.fromEntries(modes.map((mode) => [mode, value])),
  }
}

function filterValueList(value: CollectionFilterValue | undefined): readonly string[] {
  if (value === undefined) return []
  return typeof value === 'string' ? [value] : value
}

function singleFilterValue(value: CollectionFilterValue | undefined): string | null {
  return filterValueList(value)[0] ?? null
}

export function offersSortDirection(definition: CollectionDefinition): boolean {
  return definition.sortDirection !== false
}

export function groupsOnLayout(definition: CollectionDefinition, layout: Layout): boolean {
  return drawnLayouts[layout].groups && (definition.groupLayouts?.includes(layout) ?? true)
}

export function filtersOnLayout(definition: CollectionDefinition, layout: Layout): boolean {
  return definition.filterLayouts?.includes(layout) ?? true
}

export function offersGroupBy(definition: CollectionDefinition): boolean {
  return (
    Object.keys(definition.groupings ?? {}).length > 0 &&
    (Object.keys(definition.layouts) as Layout[]).some((layout) => groupsOnLayout(definition, layout))
  )
}

function sortItemsOf(definition: CollectionDefinition, texts: CollectionTexts): ViewSettingsItem[] {
  const sorts = definition.sorts ?? []
  if (sorts.length === 0) return []
  const sortBy: ViewSettingsItem = {
    kind: 'single',
    id: collectionSettingsIds.sort,
    label: texts.sortBy,
    options: sorts.map((id) => ({
      value: id,
      label: definition.labels.sorts?.[id] ?? id,
    })),
  }
  if (!offersSortDirection(definition)) return [sortBy]
  return [
    sortBy,
    {
      kind: 'toggle',
      id: collectionSettingsIds.sortDirection,
      label: texts.sortDescending,
    },
  ]
}

function groupItemOf(definition: CollectionDefinition, texts: CollectionTexts): ViewSettingsItem | null {
  if (!offersGroupBy(definition)) return null
  const groupIds = Object.keys(definition.groupings ?? {})
  return {
    kind: 'single',
    id: collectionSettingsIds.groupBy,
    label: texts.groupBy,
    allLabel: texts.noGrouping,
    options: groupIds.map((id) => ({
      value: id,
      label: definition.labels.groupings?.[id] ?? id,
    })),
  }
}

function densityItemOf(definition: CollectionDefinition, texts: CollectionTexts): ViewSettingsItem | null {
  if (!definition.density) return null
  return {
    kind: 'single',
    id: collectionSettingsIds.density,
    label: texts.density,
    options: collectionDensities.map((density) => ({
      value: density,
      label: texts.densities[density],
    })),
  }
}

function subRecordsItemOf(definition: CollectionDefinition, texts: CollectionTexts): ViewSettingsItem | null {
  if (!definition.record.subRecords?.hideable) return null
  return {
    kind: 'toggle',
    id: collectionSettingsIds.subRecords,
    label: texts.showSubRecords,
  }
}

function filterItemsOf(definition: CollectionDefinition, texts: CollectionTexts): ViewSettingsItem[] {
  return Object.entries(definition.filters ?? {}).map(([id, filter]) => {
    const base = {
      id: `${collectionSettingsIds.filterPrefix}${id}`,
      label: definition.labels.filters?.[id] ?? id,
      icon: filter.icon,
      countsAsFilter: true,
    }
    const anyValue = definition.labels.anyValue?.[id]
    const item: ViewSettingsItem = filter.multiple
      ? { ...base, kind: 'multi', ...(anyValue && { allLabel: anyValue }) }
      : { ...base, kind: 'single', allLabel: anyValue ?? texts.anyValue }
    const options = filter.options
    if (typeof options === 'string' || 'by' in options) return item
    return {
      ...item,
      options: options.map((optionId) => ({
        value: optionId,
        label: collectionOptionLabel(definition, id, optionId, undefined, 'filter'),
      })),
    }
  })
}

function hideableFieldsOf(definition: CollectionDefinition): ViewSettingsFieldDefinition[] {
  return definition.columns
    .filter((column) => column.hideable)
    .map((column) => ({
      id: column.id,
      label: definition.labels.columns[column.id] ?? column.id,
      icon: column.icon,
    }))
}

function defaultsOf(
  definition: CollectionDefinition,
  initial: CollectionState,
  fieldIds: readonly string[],
): Record<string, JsonValue> {
  const defaults: Record<string, JsonValue> = {}
  const sorts = definition.sorts ?? []
  if (sorts.length > 0) {
    defaults[collectionSettingsIds.sort] = initial.sort?.id ?? sorts[0] ?? ''
    if (offersSortDirection(definition)) {
      defaults[collectionSettingsIds.sortDirection] = initial.sort?.direction === 'desc'
    }
  }
  if (offersGroupBy(definition)) {
    defaults[collectionSettingsIds.groupBy] = initial.groupBy
  }
  if (definition.density) {
    defaults[collectionSettingsIds.density] = initial.density
  }
  if (definition.record.subRecords?.hideable) {
    defaults[collectionSettingsIds.subRecords] = initial.showSubRecords
  }
  for (const [id, filter] of Object.entries(definition.filters ?? {})) {
    defaults[`${collectionSettingsIds.filterPrefix}${id}`] = filter.multiple
      ? [...filterValueList(initial.filters[id])]
      : singleFilterValue(initial.filters[id])
  }
  if (fieldIds.length > 0) {
    defaults[collectionSettingsIds.columns] = initial.visibleColumns.filter((id) => fieldIds.includes(id))
  }
  return defaults
}

export function resolveCollectionSettings<const D extends CollectionDefinition>(
  definition: D,
  texts: CollectionTextsOf<D>,
): ViewSettingsSchema<ViewSettingsDefinition> | null {
  const input: CollectionDefinition = definition
  const resolved: CollectionTexts = texts

  const display = [
    ...sortItemsOf(input, resolved),
    groupItemOf(input, resolved),
    densityItemOf(input, resolved),
    subRecordsItemOf(input, resolved),
  ].filter((item): item is ViewSettingsItem => item !== null)
  const filters = filterItemsOf(input, resolved)
  const fields = hideableFieldsOf(input)
  const modes = collectionLayoutModes(input)
  if (modes.length === 0 && display.length === 0 && filters.length === 0 && fields.length === 0) {
    return null
  }

  const sections: ViewSettingsSection[] = []
  if (display.length > 0) {
    sections.push({
      id: 'display',
      label: resolved.organizeBy,
      items: display,
    })
  }
  if (filters.length > 0) {
    sections.push({ id: 'filters', label: resolved.filters, items: filters })
  }

  const sortIds: readonly string[] = [collectionSettingsIds.sort, collectionSettingsIds.sortDirection]
  const drawsItem = (layout: Layout, id: string) =>
    (id !== collectionSettingsIds.groupBy || groupsOnLayout(input, layout)) &&
    (!sortIds.includes(id) || drawnLayouts[layout].sorts) &&
    (id !== collectionSettingsIds.density || drawnLayouts[layout].density) &&
    (id !== collectionSettingsIds.subRecords || drawnLayouts[layout].subRecords)
  const overrides: ViewSettingsLayoutOverrideShape[] = modes.flatMap((layout) => {
    const hidden = display.filter((item) => !drawsItem(layout, item.id))
    const shownSections = sections.filter((section) =>
      section.id === 'display'
        ? hidden.length < display.length
        : section.id !== 'filters' || filtersOnLayout(input, layout),
    )
    if (hidden.length === 0 && shownSections.length === sections.length) {
      return []
    }
    return [
      {
        layout,
        ...(shownSections.length < sections.length ? { sections: shownSections.map((section) => section.id) } : {}),
        ...(hidden.length > 0
          ? {
              items: Object.fromEntries(hidden.map((item) => [item.id, { hidden: true }])),
            }
          : {}),
      },
    ]
  })
  const initial = initialCollectionState(input) as unknown as CollectionState
  const schema: ViewSettingsDefinition & {
    readonly defaults: Record<string, JsonValue>
  } = {
    version: 1,
    modes:
      modes.length === 0
        ? undefined
        : modes.map((layout) => ({
            value: layout,
            label: resolved.layouts[layout],
            icon: drawnLayouts[layout].icon,
          })),
    layouts: overrides.length === 0 ? undefined : overrides,
    sections,
    fields:
      fields.length > 0
        ? {
            id: collectionSettingsIds.columns,
            label: resolved.visibleColumns,
            fields,
            showAllLabel: resolved.showAllColumns,
          }
        : undefined,
    labels: {
      trigger: resolved.display,
      clearFilters: resolved.clearFilters,
      reset: resolved.reset,
      savePreference: resolved.savePreference,
    },
    defaults: withLayoutModes(
      modes,
      initial.layout,
      defaultsOf(
        input,
        initial,
        fields.map((field) => field.id),
      ),
    ),
  }
  return defineViewSettings<ViewSettingsDefinition>(schema as never)
}
