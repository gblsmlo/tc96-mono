export type ViewSwitcherIconName = string

export interface ViewSwitcherSchemaView<V extends string = string> {
  readonly id: V
  readonly label: string
  readonly icon?: ViewSwitcherIconName
}

export const viewSwitcherActionNames = ['rename', 'duplicate', 'delete', 'update'] as const

export type ViewSwitcherActionName = (typeof viewSwitcherActionNames)[number]

export interface ViewSwitcherGroup {
  readonly id: string
  readonly label: string
  readonly showLabel?: boolean
  /** Draws a divider before the group when it follows another; defaults to `true`. */
  readonly separated?: boolean
  readonly searchable?: boolean
  readonly views?: readonly ViewSwitcherSchemaView[]
  readonly actions?: readonly ViewSwitcherActionName[]
}

export interface ViewSwitcherSearchDefinition {
  readonly label?: string
  readonly placeholder?: string
  readonly minViews?: number
}

export interface ViewSwitcherLabels {
  readonly create?: string
  readonly delete?: string
  readonly duplicate?: string
  readonly empty?: string
  /** Trigger text while `modified`; `{label}` is the selected view. Defaults to `{label}`. */
  readonly modified?: string
  /** Name of a view's options button; `{label}` is the view. Defaults to `Opções de {label}`. */
  readonly options?: string
  readonly rename?: string
  readonly trigger?: string
  /** Text of the update item; `{label}` is the selected view. Defaults to `Atualizar view`. */
  readonly update?: string
}

const labelToken = '{label}'

/** Writes a schema text, putting `label` in place of every `{label}`. */
export function formatViewSwitcherLabel(template: string, label: string) {
  return template.replaceAll(labelToken, label)
}

export interface ViewSwitcherDefinition {
  readonly groups: readonly ViewSwitcherGroup[]
  readonly defaultView?: string
  readonly search?: ViewSwitcherSearchDefinition
  readonly labels?: ViewSwitcherLabels
}

export type AnyViewSwitcherSchema = ViewSwitcherDefinition

type GroupsOf<S> = S extends { readonly groups: readonly (infer G)[] } ? G : never

export type GroupIdOf<S> =
  GroupsOf<S> extends infer G ? (G extends { readonly id: infer Id extends string } ? Id : never) : never

export type RuntimeGroupIdOf<S> =
  GroupsOf<S> extends infer G
    ? G extends { readonly id: infer Id extends string }
      ? G extends { readonly views: readonly unknown[] }
        ? never
        : Id
      : never
    : never

type StaticViewIdOf<S> =
  GroupsOf<S> extends infer G
    ? G extends {
        readonly views: readonly { readonly id: infer V extends string }[]
      }
      ? V
      : never
    : never

export type ViewIdOf<S> = [RuntimeGroupIdOf<S>] extends [never] ? StaticViewIdOf<S> : string

export type ViewSwitcherValue<S> = ViewIdOf<S> | null

export type ViewSwitcherSchema<D extends ViewSwitcherDefinition = ViewSwitcherDefinition> = D

export type ViewSwitcherRuntimeViews<S> = {
  readonly [Id in RuntimeGroupIdOf<S>]?: readonly ViewSwitcherSchemaView[]
}

export type ViewSwitcherRuntimeLoading<S> = {
  readonly [Id in RuntimeGroupIdOf<S>]?: boolean
}

export interface ResolvedViewSwitcherGroup {
  readonly actions: readonly ViewSwitcherActionName[]
  readonly id: string
  readonly label: string
  readonly loading: boolean
  readonly separated: boolean
  readonly showLabel: boolean
  readonly views: readonly ViewSwitcherSchemaView[]
}

export interface ResolveViewSwitcherOptions<S> {
  readonly loading?: ViewSwitcherRuntimeLoading<S>
  readonly locale?: string
  readonly query?: string
  readonly views?: ViewSwitcherRuntimeViews<S>
}

type RuntimeRecord<T> = Readonly<Record<string, T | undefined>>

const defaultLocale = 'pt-BR'

function fail(message: string): never {
  throw new Error(`defineViewSwitcher: ${message}`)
}

function isRuntimeGroup(group: ViewSwitcherGroup) {
  return group.views === undefined
}

function isSearchable(group: ViewSwitcherGroup) {
  return group.searchable !== false
}

function asRuntime<T>(value: unknown): RuntimeRecord<T> {
  return typeof value === 'object' && value !== null ? (value as RuntimeRecord<T>) : {}
}

function viewsOfGroup(
  group: ViewSwitcherGroup,
  runtime: RuntimeRecord<readonly ViewSwitcherSchemaView[]>,
): readonly ViewSwitcherSchemaView[] {
  return group.views ?? runtime[group.id] ?? []
}

function validateSchema(schema: ViewSwitcherDefinition) {
  if (schema.groups.length === 0) fail('groups must not be empty')

  const groupIds = new Set<string>()
  const viewIds = new Set<string>()
  for (const group of schema.groups) {
    if (groupIds.has(group.id)) fail(`duplicate group id "${group.id}"`)
    groupIds.add(group.id)
    for (const view of group.views ?? []) {
      if (viewIds.has(view.id)) fail(`duplicate view id "${view.id}"`)
      viewIds.add(view.id)
    }
    const actions = new Set<string>()
    for (const action of group.actions ?? []) {
      if (!(viewSwitcherActionNames as readonly string[]).includes(action)) {
        fail(`group "${group.id}" has unknown action "${action}"`)
      }
      if (actions.has(action)) {
        fail(`group "${group.id}" lists action "${action}" twice`)
      }
      actions.add(action)
    }
  }

  const { defaultView } = schema
  const hasRuntimeGroup = schema.groups.some(isRuntimeGroup)
  if (defaultView !== undefined && !hasRuntimeGroup && !viewIds.has(defaultView)) {
    fail(`defaultView "${defaultView}" is not a view`)
  }

  const minViews = schema.search?.minViews
  if (minViews !== undefined && (!Number.isInteger(minViews) || minViews < 0)) {
    fail('search.minViews must be a whole number from 0')
  }
}

/** Validates a schema and returns it, throwing on the first problem found. */
export function defineViewSwitcher<const D extends ViewSwitcherDefinition>(
  schema: D & { readonly defaultView?: ViewIdOf<D> },
): ViewSwitcherSchema<D>
export function defineViewSwitcher(schema: ViewSwitcherDefinition): unknown {
  validateSchema(schema)
  return schema
}

/**
 * Lists every view of the schema in group order: the static ones and, for a
 * group without views in the schema, the ones passed at runtime.
 */
export function listViewSwitcherViews<S extends AnyViewSwitcherSchema>(
  schema: S,
  views?: ViewSwitcherRuntimeViews<S>,
): readonly ViewSwitcherSchemaView[]
export function listViewSwitcherViews(
  schema: ViewSwitcherDefinition,
  views?: unknown,
): readonly ViewSwitcherSchemaView[] {
  return listViewsWide(schema, views)
}

function listViewsWide(schema: ViewSwitcherDefinition, views: unknown): readonly ViewSwitcherSchemaView[] {
  const runtime = asRuntime<readonly ViewSwitcherSchemaView[]>(views)
  return schema.groups.flatMap((group) => viewsOfGroup(group, runtime))
}

/**
 * Returns true when the schema has `search` and the views of its searchable
 * groups reach `search.minViews`.
 */
export function showsViewSwitcherSearch<S extends AnyViewSwitcherSchema>(
  schema: S,
  views?: ViewSwitcherRuntimeViews<S>,
): boolean
export function showsViewSwitcherSearch(schema: ViewSwitcherDefinition, views?: unknown): boolean {
  if (schema.search === undefined) return false
  const runtime = asRuntime<readonly ViewSwitcherSchemaView[]>(views)
  const searchableCount = schema.groups
    .filter(isSearchable)
    .reduce((count, group) => count + viewsOfGroup(group, runtime).length, 0)
  return searchableCount >= (schema.search.minViews ?? 0)
}

/**
 * Returns the groups the popover shows: each searchable group with its views
 * whose label holds `query` (case-insensitive, in `locale`), every other group
 * whole, dropping a group with no view left unless it is loading.
 */
export function resolveViewSwitcherGroups<S extends AnyViewSwitcherSchema>(
  schema: S,
  options?: ResolveViewSwitcherOptions<S>,
): readonly ResolvedViewSwitcherGroup[]
export function resolveViewSwitcherGroups(
  schema: ViewSwitcherDefinition,
  options: {
    readonly loading?: unknown
    readonly locale?: string
    readonly query?: string
    readonly views?: unknown
  } = {},
): readonly ResolvedViewSwitcherGroup[] {
  const locale = options.locale ?? defaultLocale
  const needle = (options.query ?? '').trim().toLocaleLowerCase(locale)
  const runtimeViews = asRuntime<readonly ViewSwitcherSchemaView[]>(options.views)
  const runtimeLoading = asRuntime<boolean>(options.loading)
  return schema.groups.flatMap((group) => {
    const loading = isRuntimeGroup(group) && runtimeLoading[group.id] === true
    const groupViews = viewsOfGroup(group, runtimeViews)
    const views = isSearchable(group)
      ? groupViews.filter((view) => view.label.toLocaleLowerCase(locale).includes(needle))
      : groupViews
    if (views.length === 0 && !loading) return []
    return [
      {
        actions: group.actions ?? [],
        id: group.id,
        label: group.label,
        loading,
        separated: group.separated !== false,
        showLabel: group.showLabel === true,
        views,
      },
    ]
  })
}

function defaultValueWide(schema: ViewSwitcherDefinition): string | null {
  if (schema.defaultView !== undefined) return schema.defaultView
  const firstStatic = schema.groups.find((group) => group.views?.length)
  return firstStatic?.views?.[0]?.id ?? null
}

/** Returns the starting selection: `defaultView`, else the first static view, else `null`. */
export function defaultViewSwitcherValue<S extends AnyViewSwitcherSchema>(schema: S): ViewSwitcherValue<S>
export function defaultViewSwitcherValue(schema: ViewSwitcherDefinition): unknown {
  return defaultValueWide(schema)
}

/**
 * Reads a stored selection back without ever throwing: a view id the schema
 * or the runtime views still list is kept, anything else gives the default.
 * @param views The runtime views; pass them once loaded, or a stored runtime view is dropped.
 */
export function restoreViewSwitcherValue<S extends AnyViewSwitcherSchema>(
  schema: S,
  stored: unknown,
  views?: ViewSwitcherRuntimeViews<S>,
): ViewSwitcherValue<S>
export function restoreViewSwitcherValue(schema: ViewSwitcherDefinition, stored: unknown, views?: unknown): unknown {
  if (typeof stored !== 'string') return defaultValueWide(schema)
  const known = listViewsWide(schema, views).some((view) => view.id === stored)
  return known ? stored : defaultValueWide(schema)
}
