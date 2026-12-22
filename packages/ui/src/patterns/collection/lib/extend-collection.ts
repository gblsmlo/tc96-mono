import type {
  CollectionAddInput,
  CollectionChangeCheck,
  CollectionChangeInput,
  CollectionExtendCheck,
  CollectionExtended,
  CollectionRemoveInput,
} from '../types/checks'
import type {
  CollectionActionInput,
  CollectionColumnInput,
  CollectionDefinition,
  CollectionFilterInput,
} from '../types/definition'
import { collectionTextKeys } from './collection-text-keys'
import { defineCollection } from './define-collection'

type Plain = { [key: string]: unknown }

interface AddedIds {
  readonly columns?: readonly string[]
  readonly actions?: readonly string[]
}

const extensionKeys = ['add', 'change', 'remove']
const changeKeys = [
  'actions',
  'columns',
  'create',
  'defaults',
  'filters',
  'groupLayouts',
  'labels',
  'kanban',
  'layouts',
  'list',
  'sortDirection',
  'texts',
]
const changeLabelKeys = [
  'actions',
  'anyValue',
  'columns',
  'create',
  'filters',
  'groupings',
  'options',
  'sorts',
  'views',
]
const removeKeys = ['actions', 'columns', 'filters', 'groupings', 'layouts', 'sorts', 'views']
const removeFlagKeys = ['create', 'savePreference', 'savedViews', 'selection']
const addKeys = ['actions', 'columns', 'filters', 'labels', 'sorts', 'subRecords', 'views']
const columnPatchKeys = ['align', 'grow', 'headerHidden', 'hideable', 'icon', 'loading', 'size', 'sort']
const addedColumnKeys = ['after', 'id', ...columnPatchKeys]
const filterPatchKeys = ['icon', 'multiple', 'options']
const actionPatchKeys = ['choices', 'icon', 'max', 'menu', 'on', 'tone', 'when']
const defaultsKeys = [
  'density',
  'filters',
  'groupBy',
  'layout',
  'pageSize',
  'showSubRecords',
  'sort',
  'view',
  'visibleColumns',
]

function flagAt(remove: Plain, key: string, present: boolean, reason: string): boolean {
  const value = remove[key]
  if (value === undefined) return false
  if (value !== true) fail(`remove.${key}`, 'must be true')
  if (!present) fail(`remove.${key}`, reason)
  return true
}

function fail(path: string, reason: string): never {
  throw new Error(`extendCollection: ${path}: ${reason}`)
}

function isRecord(value: unknown): value is Plain {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function plain(value: unknown): Plain {
  return value as Plain
}

function recordAt(path: string, value: unknown): Plain {
  if (value === undefined) return {}
  if (!isRecord(value)) fail(path, 'must be an object')
  return value
}

function arrayAt(path: string, value: unknown): readonly unknown[] {
  if (value === undefined) return []
  if (!Array.isArray(value)) fail(path, 'must be a list')
  return value
}

function listAt(path: string, value: unknown): readonly string[] {
  return arrayAt(path, value) as readonly string[]
}

function assertKeys(path: string, value: Plain, allowed: readonly string[]): void {
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) fail(`${path}.${key}`, 'unknown key')
  }
}

function assertKnownIds(path: string, ids: Iterable<string>, known: ReadonlySet<string>, what: string): void {
  for (const id of ids) {
    if (!known.has(id)) fail(`${path}.${id}`, `unknown ${what} id`)
  }
}

function omitKeys<T>(record: Readonly<Record<string, T>>, ids: readonly string[]): Record<string, T> {
  return Object.fromEntries(Object.entries(record).filter(([key]) => !ids.includes(key)))
}

function deepMerge(base: unknown, patch: unknown): unknown {
  if (!isRecord(patch)) return patch
  const merged: Plain = isRecord(base) ? { ...base } : {}
  for (const [key, value] of Object.entries(patch)) {
    if (value !== undefined) merged[key] = deepMerge(merged[key], value)
  }
  return merged
}

function assertTextKeys(path: string, patch: unknown, tree: unknown, base: unknown): void {
  if (!isRecord(patch)) return
  for (const [key, value] of Object.entries(patch)) {
    const inTree = isRecord(tree) && Object.hasOwn(tree, key)
    const inBase = isRecord(base) && Object.hasOwn(base, key)
    if (!inTree && !inBase) fail(`${path}.${key}`, 'unknown text key')
    assertTextKeys(
      `${path}.${key}`,
      value,
      isRecord(tree) ? tree[key] : undefined,
      isRecord(base) ? base[key] : undefined,
    )
  }
}

function listOptions(options: unknown): readonly string[] | null {
  return Array.isArray(options) ? (options as readonly string[]) : null
}

function filterParent(options: unknown): string | null {
  if (typeof options !== 'object' || options === null || !('by' in options)) {
    return null
  }
  return typeof options.by === 'string' ? options.by : null
}

function dropLabelIds(labels: Plain, key: string, ids: readonly string[]): Plain {
  const current = labels[key]
  return isRecord(current) ? { ...labels, [key]: omitKeys(current, ids) } : labels
}

function patchById<T extends object>(
  path: string,
  current: Readonly<Record<string, T>>,
  patches: Plain,
  allowed: readonly string[],
  what: string,
): Record<string, T> {
  assertKnownIds(path, Object.keys(patches), new Set(Object.keys(current)), what)
  const next: Record<string, T> = { ...current }
  for (const [id, patch] of Object.entries(patches)) {
    const fields = recordAt(`${path}.${id}`, patch)
    assertKeys(`${path}.${id}`, fields, allowed)
    next[id] = { ...current[id], ...fields } as T
  }
  return next
}

function patchColumns(columns: readonly CollectionColumnInput[], patches: Plain): readonly CollectionColumnInput[] {
  const patched = patchById(
    'change.columns',
    Object.fromEntries(columns.map((column) => [column.id, column])),
    patches,
    columnPatchKeys,
    'column',
  )
  return columns.map((column) => patched[column.id] ?? column)
}

function assertAddedIds(path: string, ids: readonly string[], existing: ReadonlySet<string>): void {
  const seen = new Set<string>()
  for (const id of ids) {
    if (existing.has(id) || seen.has(id)) {
      fail(`${path}.${id}`, 'this id already exists; change it instead')
    }
    seen.add(id)
  }
}

function insertColumns(columns: readonly CollectionColumnInput[], added: readonly unknown[]): CollectionColumnInput[] {
  const next = [...columns]
  for (const [index, item] of added.entries()) {
    const entry = recordAt(`add.columns.${index}`, item)
    assertKeys(`add.columns.${index}`, entry, addedColumnKeys)
    const { after, ...column } = entry
    const id = String(column.id)
    if (typeof column.id !== 'string') fail(`add.columns.${index}.id`, 'must be a string')
    if (after === undefined) {
      next.push(column as unknown as CollectionColumnInput)
      continue
    }
    const position = next.findIndex((existing) => existing.id === after)
    if (position < 0) {
      fail(`add.columns.${id}.after`, `"${String(after)}" is not a column that stays or one added before`)
    }
    next.splice(position + 1, 0, column as unknown as CollectionColumnInput)
  }
  return next
}

function assertRemovals(
  remove: Plain,
  base: CollectionDefinition,
  defaults: Plain,
  final: {
    readonly columns: readonly CollectionColumnInput[]
    readonly filters: Readonly<Record<string, CollectionFilterInput>>
  },
): void {
  const removed = (key: string) => listAt(`remove.${key}`, remove[key])
  const known = {
    columns: new Set(base.columns.map((column) => column.id)),
    sorts: new Set(base.sorts ?? []),
    filters: new Set(Object.keys(base.filters ?? {})),
    groupings: new Set(Object.keys(base.groupings ?? {})),
    actions: new Set(Object.keys(base.actions ?? {})),
    views: new Set(base.views?.items ?? []),
    layouts: new Set(Object.keys(base.layouts)),
  }
  const what = {
    columns: 'column',
    sorts: 'sort',
    filters: 'filter',
    groupings: 'grouping',
    actions: 'action',
    views: 'view',
    layouts: 'layout',
  }
  for (const key of removeKeys) {
    for (const id of removed(key)) {
      if (!known[key as keyof typeof known].has(id)) {
        fail(`remove.${key}.${id}`, `unknown ${what[key as keyof typeof what]} id`)
      }
    }
  }

  for (const id of removed('filters')) {
    const dependent = Object.values(final.filters).some((filter) => filterParent(filter.options) === id)
    if (dependent) {
      fail(`remove.filters.${id}`, 'another filter takes its options from this one')
    }
  }
  const defaultSort = isRecord(defaults.sort) ? defaults.sort.id : undefined
  for (const id of removed('sorts')) {
    if (final.columns.some((column) => column.sort === id)) {
      fail(`remove.sorts.${id}`, 'a column header sorts by this one')
    }
    if (defaultSort === id) {
      fail(`remove.sorts.${id}`, 'the definition defaults to this sort')
    }
  }
  const kanban = base.layouts.kanban
  for (const id of removed('groupings')) {
    if (kanban?.groupBy === id) {
      fail(`remove.groupings.${id}`, 'the kanban groups by this one')
    }
  }
  for (const id of removed('views')) {
    if (defaults.view === id) {
      fail(`remove.views.${id}`, 'the definition defaults to this view')
    }
  }
  const removedLayouts = removed('layouts')
  for (const id of removedLayouts) {
    if (defaults.layout === id) {
      fail(`remove.layouts.${id}`, 'the definition defaults to this layout')
    }
  }
  if (known.layouts.size > 0 && new Set(removedLayouts).size >= known.layouts.size) {
    fail('remove.layouts', 'cannot remove every layout')
  }
}

function createOptionsOf(base: CollectionDefinition, change: Plain): readonly string[] | undefined {
  assertKeys('change.create', change, ['options'])
  if (change.options === undefined) return undefined
  if (base.create === undefined) {
    fail('change.create', 'the definition has no create')
  }
  const options = listAt('change.create.options', change.options)
  assertKnownIds('change.create.options', options, new Set(base.create.options ?? []), 'create option')
  return options
}

function orderLayouts(layouts: Plain, order: readonly string[], base: CollectionDefinition): Plain {
  const known = new Set(Object.keys(base.layouts))
  assertKnownIds('change.layouts', order, known, 'layout')
  for (const id of order) {
    if (!(id in layouts)) fail(`change.layouts.${id}`, 'this layout is removed')
  }
  const first = order.map((id) => [id, layouts[id]] as const)
  const rest = Object.entries(layouts).filter(([id]) => !order.includes(id))
  return Object.fromEntries([...first, ...rest])
}

function layoutFields(
  layouts: Plain,
  layout: 'kanban' | 'list',
  changeLayout: unknown,
  removedColumns: readonly string[],
): Plain {
  const path = `change.${layout}`
  const changed = recordAt(path, changeLayout)
  assertKeys(path, changed, ['fields'])
  if (!(layout in layouts)) {
    if (changeLayout !== undefined) {
      fail(path, `the definition has no ${layout} layout`)
    }
    return layouts
  }
  const current = layouts[layout]
  const fields =
    changed.fields === undefined
      ? isRecord(current) && current.fields !== undefined
        ? arrayAt(`layouts.${layout}.fields`, current.fields)
        : undefined
      : arrayAt(`${path}.fields`, changed.fields)
  if (fields === undefined) return layouts
  return {
    ...layouts,
    [layout]: {
      ...(isRecord(current) ? current : {}),
      fields: fields.filter((field) => !removedColumns.includes(plain(field).id as string)),
    },
  }
}

function dropRemovedDefaults(defaults: Plain, remove: Plain): Plain {
  let next = defaults
  const filters = listAt('remove.filters', remove.filters)
  if (isRecord(next.filters)) {
    next = { ...next, filters: omitKeys(next.filters, filters) }
  }
  const columns = listAt('remove.columns', remove.columns)
  if (Array.isArray(next.visibleColumns)) {
    next = {
      ...next,
      visibleColumns: next.visibleColumns.filter((id: string) => !columns.includes(id)),
    }
  }
  const groupings = listAt('remove.groupings', remove.groupings)
  if (typeof next.groupBy === 'string' && groupings.includes(next.groupBy)) {
    next = omitKeys(next, ['groupBy'])
  }
  return next
}

function dropRemovedLabels(labels: Plain, remove: Plain, stillNamed: ReadonlySet<string>): Plain {
  let next = labels
  for (const key of ['columns', 'sorts', 'filters', 'groupings', 'actions', 'views']) {
    next = dropLabelIds(next, key, listAt(`remove.${key}`, remove[key]))
  }
  const filters = listAt('remove.filters', remove.filters)
  return dropLabelIds(
    dropLabelIds(
      next,
      'options',
      filters.filter((id) => !stillNamed.has(id)),
    ),
    'anyValue',
    filters,
  )
}

export function extendCollection<
  const D extends CollectionDefinition,
  const C extends CollectionChangeInput<D> = Record<never, never>,
  const R extends CollectionRemoveInput<D> = Record<never, never>,
  const A extends CollectionAddInput = Record<never, never>,
>(
  view: D,
  extension: {
    readonly change?: C
    readonly remove?: R
    readonly add?: A
  } & NoInfer<CollectionExtendCheck<D, R, A> & CollectionChangeCheck<D, C, R, A>>,
): CollectionExtended<D, R, A> {
  const base: CollectionDefinition = view
  const input = plain(extension)
  assertKeys('extension', input, extensionKeys)
  const change = recordAt('change', input.change)
  const remove = recordAt('remove', input.remove)
  const add = recordAt('add', input.add)
  assertKeys('change', change, changeKeys)
  assertKeys('remove', remove, [...removeKeys, ...removeFlagKeys])
  assertKeys('add', add, addKeys)

  const changeLabels = recordAt('change.labels', change.labels)
  assertKeys('change.labels', changeLabels, changeLabelKeys)
  const changeDefaults = recordAt('change.defaults', change.defaults)
  assertKeys('change.defaults', changeDefaults, defaultsKeys)
  assertTextKeys('change.texts', change.texts, collectionTextKeys, base.texts)

  const columnIds = new Set(base.columns.map((column) => column.id))
  const sortIds = new Set(base.sorts ?? [])
  const filterIds = new Set(Object.keys(base.filters ?? {}))
  const groupingIds = new Set(Object.keys(base.groupings ?? {}))
  const actionIds = new Set(Object.keys(base.actions ?? {}))
  const viewIds = new Set(base.views?.items ?? [])
  const labelViewIds = new Set(base.views?.all ? [...viewIds, 'all'] : viewIds)

  const labelTargets: readonly (readonly [string, ReadonlySet<string>, string])[] = [
    ['columns', columnIds, 'column'],
    ['sorts', sortIds, 'sort'],
    ['filters', filterIds, 'filter'],
    ['actions', actionIds, 'action'],
    ['views', labelViewIds, 'view'],
    ['groupings', groupingIds, 'grouping'],
    ['options', filterIds, 'filter'],
    ['anyValue', filterIds, 'filter'],
  ]
  for (const [key, known, what] of labelTargets) {
    const path = `change.labels.${key}`
    assertKnownIds(path, Object.keys(recordAt(path, changeLabels[key])), known, what)
  }
  const changeOptionLabels = recordAt('change.labels.options', changeLabels.options)

  const baseFilters: Readonly<Record<string, CollectionFilterInput>> = base.filters ?? {}
  const baseActions: Readonly<Record<string, CollectionActionInput>> = base.actions ?? {}
  const patchedColumns = patchColumns(base.columns, recordAt('change.columns', change.columns))
  const patchedFilters = patchById<CollectionFilterInput>(
    'change.filters',
    baseFilters,
    recordAt('change.filters', change.filters),
    filterPatchKeys,
    'filter',
  )
  const patchedActions = patchById<CollectionActionInput>(
    'change.actions',
    baseActions,
    recordAt('change.actions', change.actions),
    actionPatchKeys,
    'action',
  )

  for (const [filterId, optionLabels] of Object.entries(changeOptionLabels)) {
    const offered = listOptions(patchedFilters[filterId]?.options)
    if (offered === null) continue
    for (const optionId of Object.keys(recordAt(`change.labels.options.${filterId}`, optionLabels))) {
      if (!offered.includes(optionId)) {
        fail(`change.labels.options.${filterId}.${optionId}`, 'this filter does not offer this option')
      }
    }
  }

  const addColumns = arrayAt('add.columns', add.columns)
  const addColumnIds = addColumns.map((entry) => String(recordAt('add.columns', entry).id))
  const addSorts = listAt('add.sorts', add.sorts)
  const addViews = listAt('add.views', add.views)
  const addFilters = recordAt('add.filters', add.filters)
  const addActions = recordAt('add.actions', add.actions)
  assertAddedIds('add.columns', addColumnIds, columnIds)
  assertAddedIds('add.sorts', addSorts, sortIds)
  assertAddedIds('add.views', addViews, viewIds)
  assertAddedIds('add.filters', Object.keys(addFilters), filterIds)
  assertAddedIds('add.actions', Object.keys(addActions), actionIds)
  const addLabels = recordAt('add.labels', add.labels)
  assertKeys('add.labels', addLabels, changeLabelKeys)

  const createOptions = createOptionsOf(base, recordAt('change.create', change.create))

  const defaultsBefore: Plain = { ...plain(base.defaults), ...changeDefaults }

  const removedColumns = listAt('remove.columns', remove.columns)
  const removedSorts = listAt('remove.sorts', remove.sorts)
  const removedFilters = listAt('remove.filters', remove.filters)
  const removedGroupings = listAt('remove.groupings', remove.groupings)
  const removedActions = listAt('remove.actions', remove.actions)
  const removedViews = listAt('remove.views', remove.views)
  const removedLayouts = listAt('remove.layouts', remove.layouts)

  const columns = insertColumns(
    patchedColumns.filter((column) => !removedColumns.includes(column.id)),
    addColumns,
  )
  const filters: Record<string, CollectionFilterInput> = {
    ...omitKeys(patchedFilters, removedFilters),
    ...(addFilters as Record<string, CollectionFilterInput>),
  }
  const actions: Record<string, CollectionActionInput> = {
    ...omitKeys(patchedActions, removedActions),
    ...(addActions as Record<string, CollectionActionInput>),
  }

  assertRemovals(remove, base, defaultsBefore, { columns, filters })

  const filterIdsAfter = new Set(Object.keys(filters))
  const changeDefaultFilters = recordAt('change.defaults.filters', changeDefaults.filters)
  assertKnownIds('change.defaults.filters', Object.keys(changeDefaultFilters), filterIdsAfter, 'filter')

  const groupingsAfter = omitKeys(base.groupings ?? {}, removedGroupings)
  const stillNamed = new Set([
    ...columns.map((column) => column.id),
    ...Object.keys(groupingsAfter),
    ...Object.keys(actions),
  ])
  const dropSavedViews = flagAt(remove, 'savedViews', base.views?.saved === true, 'the definition has no saved views')
  const dropSavePreference = flagAt(
    remove,
    'savePreference',
    base.savePreference === true,
    'the definition does not set savePreference',
  )
  const dropCreate = flagAt(remove, 'create', base.create !== undefined, 'the definition has no create')
  const dropSelection = flagAt(remove, 'selection', base.selection === true, 'the definition does not set selection')
  if (dropCreate && change.create !== undefined) {
    fail('change.create', 'the create control is removed')
  }
  if (change.sortDirection !== undefined) {
    if (typeof change.sortDirection !== 'boolean') {
      fail('change.sortDirection', 'must be a boolean')
    }
    if (base.sorts === undefined && addSorts.length === 0) {
      fail('change.sortDirection', 'the definition has no sorts')
    }
  }
  const groupLayouts =
    change.groupLayouts === undefined ? undefined : listAt('change.groupLayouts', change.groupLayouts)
  if (groupLayouts !== undefined) {
    assertKnownIds('change.groupLayouts', groupLayouts, new Set(Object.keys(base.layouts)), 'layout')
  }

  const result: Plain = {
    ...base,
    columns,
    layouts: layoutFields(
      layoutFields(
        orderLayouts(omitKeys(plain(base.layouts), removedLayouts), listAt('change.layouts', change.layouts), base),
        'list',
        change.list,
        removedColumns,
      ),
      'kanban',
      change.kanban,
      removedColumns,
    ),
    labels: deepMerge(dropRemovedLabels(deepMerge(base.labels, changeLabels) as Plain, remove, stillNamed), addLabels),
  }
  if (base.sorts !== undefined || addSorts.length > 0) {
    result.sorts = [...(base.sorts ?? []).filter((id) => !removedSorts.includes(id)), ...addSorts]
  }
  if (base.filters !== undefined || Object.keys(addFilters).length > 0) {
    result.filters = filters
  }
  if (base.actions !== undefined || Object.keys(addActions).length > 0) {
    result.actions = actions
  }
  if (base.groupings !== undefined) {
    result.groupings = groupingsAfter
  }
  if (change.sortDirection !== undefined) {
    result.sortDirection = change.sortDirection
  }
  if (groupLayouts !== undefined) result.groupLayouts = groupLayouts
  if (dropCreate) {
    result.labels = omitKeys(plain(result.labels), ['create'])
  }
  if (base.views !== undefined || addViews.length > 0) {
    result.views = {
      ...base.views,
      items: [...(base.views?.items ?? []).filter((id) => !removedViews.includes(id)), ...addViews],
    }
  }
  if (createOptions !== undefined) {
    result.create = { ...base.create, options: createOptions }
    const create = plain(result.labels).create
    if (isRecord(create)) {
      result.labels = {
        ...plain(result.labels),
        create: Object.fromEntries(Object.entries(create).filter(([id]) => createOptions.includes(id))),
      }
    }
  }
  if (base.defaults !== undefined || change.defaults !== undefined) {
    result.defaults = dropRemovedDefaults(defaultsBefore, remove)
  }
  if (base.texts !== undefined || change.texts !== undefined) {
    result.texts = deepMerge(base.texts, change.texts ?? {})
  }

  const previous = plain(base).__added as AddedIds | undefined
  if (previous !== undefined || addColumnIds.length > 0 || Object.keys(addActions).length > 0) {
    result.__added = {
      columns: [...(previous?.columns ?? []).filter((id) => !removedColumns.includes(id)), ...addColumnIds],
      actions: [...(previous?.actions ?? []).filter((id) => !removedActions.includes(id)), ...Object.keys(addActions)],
    }
  }

  if (add.subRecords !== undefined) {
    if (base.record.subRecords !== undefined) {
      fail('add.subRecords', 'the definition already has sub-records')
    }
    result.record = {
      ...base.record,
      subRecords: recordAt('add.subRecords', add.subRecords),
    }
  }

  if (dropSavedViews && isRecord(result.views)) {
    result.views = omitKeys(result.views, ['saved'])
  }
  const dropped = [
    ...(dropSavePreference ? ['savePreference'] : []),
    ...(dropSelection ? ['selection'] : []),
    ...(dropCreate ? ['create'] : []),
  ]
  const final = omitKeys(result, dropped)

  try {
    defineCollection(final as never)
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(error.message.replace(/^defineCollection:/, 'extendCollection:'))
    }
    throw error
  }

  return final as unknown as CollectionExtended<D, R, A>
}
