export type JsonValue = string | number | boolean | null | readonly JsonValue[] | { readonly [key: string]: JsonValue }

type JsonRecord = { readonly [key: string]: JsonValue }

export type ViewSettingsIconName = string

export type ViewSettingsAppearance =
  { readonly kind: 'status'; readonly value: string } | { readonly kind: 'priority'; readonly value: string }

export interface ViewSettingsSchemaOption<V extends string = string> {
  readonly value: V
  readonly label: string
  readonly icon?: ViewSettingsIconName
  readonly appearance?: ViewSettingsAppearance
}

interface ViewSettingsItemBase {
  readonly id: string
  readonly label: string
  readonly icon?: ViewSettingsIconName
  readonly countsAsFilter?: boolean
}

interface ViewSettingsChoiceItem extends ViewSettingsItemBase {
  readonly options?: readonly ViewSettingsSchemaOption[]
  readonly allLabel?: string
}

export interface ViewSettingsSingleItem extends ViewSettingsChoiceItem {
  readonly kind: 'single'
}

export interface ViewSettingsMultiItem extends ViewSettingsChoiceItem {
  readonly kind: 'multi'
}

export interface ViewSettingsToggleItem extends ViewSettingsItemBase {
  readonly kind: 'toggle'
}

export type ViewSettingsItem = ViewSettingsSingleItem | ViewSettingsMultiItem | ViewSettingsToggleItem

export interface ViewSettingsSection {
  readonly id: string
  readonly label: string
  readonly items: readonly ViewSettingsItem[]
}

export interface ViewSettingsFieldDefinition {
  readonly id: string
  readonly label: string
  readonly icon?: ViewSettingsIconName
  readonly typeLabel?: string
}

export interface ViewSettingsFieldsDefinition {
  readonly id: string
  readonly label: string
  readonly fields: readonly ViewSettingsFieldDefinition[]
  readonly showAllLabel?: string
}

export interface ViewSettingsLabels {
  readonly trigger?: string
  readonly clearFilters?: string
  readonly reset?: string
  readonly savePreference?: string
}

interface ViewSettingsItemOverrideShape {
  readonly hidden?: true
  readonly label?: string
  readonly options?: readonly string[]
}

export interface ViewSettingsLayoutOverrideShape {
  readonly layout: string
  readonly sections?: readonly string[]
  readonly items?: { readonly [id: string]: ViewSettingsItemOverrideShape }
  readonly fields?: readonly string[]
  readonly defaults?: JsonRecord
}

export interface ViewSettingsDefinition {
  readonly version: number
  readonly modes?: readonly ViewSettingsSchemaOption[]
  readonly sections: readonly ViewSettingsSection[]
  readonly fields?: ViewSettingsFieldsDefinition
  readonly labels?: ViewSettingsLabels
  readonly layouts?: readonly ViewSettingsLayoutOverrideShape[]
}

export type ModeValueOf<D> = D extends {
  readonly modes: readonly { readonly value: infer M }[]
}
  ? M
  : never

export type SectionIdOf<D> = D extends {
  readonly sections: readonly { readonly id: infer I }[]
}
  ? I
  : never

export type ItemsOf<D> = D extends {
  readonly sections: readonly { readonly items: readonly (infer I)[] }[]
}
  ? I
  : never

export type ItemIdOf<D> = ItemsOf<D> extends infer I ? (I extends { readonly id: infer Id } ? Id : never) : never

export type FieldIdOf<D> = D extends {
  readonly fields: { readonly fields: readonly { readonly id: infer F }[] }
}
  ? F
  : never

type FieldsGroupIdOf<D> = D extends {
  readonly fields: { readonly id: infer G extends string }
}
  ? G
  : never

export type OptionValueOf<I> = I extends {
  readonly options: readonly { readonly value: infer V }[]
}
  ? V
  : string

export type OptionValueOfItem<D, Id> = OptionValueOf<Extract<ItemsOf<D>, { readonly id: Id }>>

export type RuntimeItemIdOf<D> =
  ItemsOf<D> extends infer I
    ? I extends { readonly kind: 'single' | 'multi'; readonly id: infer Id }
      ? I extends { readonly options: readonly unknown[] }
        ? never
        : Id
      : never
    : never

export type ViewSettingsItemValue<I> = I extends { readonly kind: 'toggle' }
  ? boolean
  : I extends { readonly kind: 'multi' }
    ? readonly OptionValueOf<I>[]
    : I extends { readonly kind: 'single' }
      ? I extends { readonly allLabel: string }
        ? OptionValueOf<I> | null
        : OptionValueOf<I>
      : never

export type ViewSettingsLayoutValue<D> = {
  readonly [
    I in ItemsOf<D> as I extends {
      readonly id: infer Id extends string
    }
      ? Id
      : never
  ]: ViewSettingsItemValue<I>
} & {
  readonly [K in FieldsGroupIdOf<D>]: readonly FieldIdOf<D>[]
}

export type ViewSettingsValue<D> = D extends {
  readonly modes: readonly { readonly value: string }[]
}
  ? {
      readonly mode: ModeValueOf<D>
      readonly layouts: {
        readonly [M in ModeValueOf<D> & string]: ViewSettingsLayoutValue<D>
      }
    }
  : ViewSettingsLayoutValue<D>

export interface ViewSettingsLayoutOverride<D> {
  readonly layout: ModeValueOf<D>
  readonly sections?: readonly SectionIdOf<D>[]
  readonly items?: {
    readonly [Id in ItemIdOf<D> & string]?: {
      readonly hidden?: true
      readonly label?: string
      readonly options?: readonly OptionValueOfItem<D, Id>[]
    }
  }
  readonly fields?: readonly FieldIdOf<D>[]
  readonly defaults?: Partial<ViewSettingsLayoutValue<D>>
}

export type ViewSettingsSchema<D extends ViewSettingsDefinition = ViewSettingsDefinition> = D & {
  readonly defaults: ViewSettingsValue<D>
}

export type AnyViewSettingsSchema = ViewSettingsDefinition & {
  readonly defaults: unknown
}

export interface ViewSettingsSnapshot {
  readonly version: number
  readonly value: Readonly<Record<string, JsonValue>>
}

export type ViewSettingsMigrations = Readonly<
  Record<number, (value: Readonly<Record<string, JsonValue>>) => Readonly<Record<string, JsonValue>>>
>

export interface ResolvedViewSettings<S = AnyViewSettingsSchema> {
  readonly mode: ModeValueOf<S> | undefined
  readonly sections: readonly ViewSettingsSection[]
  readonly fields: ViewSettingsFieldsDefinition | undefined
  readonly defaults: ViewSettingsLayoutValue<S>
}

interface WideSchema extends ViewSettingsDefinition {
  readonly defaults: JsonRecord
}

interface WideResolved {
  readonly mode: string | undefined
  readonly sections: readonly ViewSettingsSection[]
  readonly fields: ViewSettingsFieldsDefinition | undefined
  readonly defaults: JsonRecord
}

const RESERVED_ID = 'mode'

function asRecord(value: unknown): JsonRecord {
  return isJsonRecord(value) ? value : {}
}

function asMode(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined
}

function fail(message: string): never {
  throw new Error(`defineViewSettings: ${message}`)
}

function isJsonRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function allItems(sections: readonly ViewSettingsSection[]) {
  return sections.flatMap((section) => section.items)
}

function modeIdsOf(schema: ViewSettingsDefinition): readonly string[] {
  return schema.modes?.map((mode) => mode.value) ?? []
}

function defaultModeOf(schema: WideSchema): string | undefined {
  if (!schema.modes) return undefined
  const mode = schema.defaults.mode
  if (typeof mode === 'string') return mode
  return schema.modes[0]?.value
}

function baseLayoutDefaults(schema: WideSchema, mode: string | undefined): JsonRecord {
  if (!schema.modes) return schema.defaults
  const target = mode ?? defaultModeOf(schema)
  const layouts = schema.defaults.layouts
  if (!isJsonRecord(layouts) || target === undefined) return {}
  const layout = layouts[target]
  return isJsonRecord(layout) ? layout : {}
}

function applyItemOverride(
  item: ViewSettingsItem,
  override: ViewSettingsItemOverrideShape | undefined,
): readonly ViewSettingsItem[] {
  if (override?.hidden) return []
  const label = override?.label ?? item.label
  if (item.kind === 'toggle') return [{ ...item, label }]
  const allowed = override?.options
  if (!allowed || !item.options) return [{ ...item, label }]
  const options = item.options.filter((option) => allowed.includes(option.value))
  return [{ ...item, label, options }]
}

function resolveLayoutWide(schema: WideSchema, mode: string | undefined): WideResolved {
  const override = mode === undefined ? undefined : schema.layouts?.find((entry) => entry.layout === mode)
  const sectionSource = override?.sections
    ? override.sections.flatMap((id) => schema.sections.filter((section) => section.id === id))
    : schema.sections
  const sections = sectionSource.map((section) => ({
    ...section,
    items: section.items.flatMap((item) => applyItemOverride(item, override?.items?.[item.id])),
  }))
  const fieldIds = override?.fields
  const fields =
    schema.fields && fieldIds
      ? {
          ...schema.fields,
          fields: fieldIds.flatMap((id) => (schema.fields?.fields ?? []).filter((field) => field.id === id)),
        }
      : schema.fields
  return {
    mode,
    sections,
    fields,
    defaults: { ...baseLayoutDefaults(schema, mode), ...override?.defaults },
  }
}

function hasOption(item: ViewSettingsItem, value: string) {
  if (item.kind === 'toggle' || !item.options) return true
  return item.options.some((option) => option.value === value)
}

function isValidItemValue(item: ViewSettingsItem, value: unknown): boolean {
  switch (item.kind) {
    case 'toggle':
      return typeof value === 'boolean'
    case 'single':
      if (value === null) return item.allLabel !== undefined
      return typeof value === 'string' && hasOption(item, value)
    case 'multi':
      return Array.isArray(value) && value.every((entry) => typeof entry === 'string' && hasOption(item, entry))
  }
}

function isValidFieldsValue(fields: ViewSettingsFieldsDefinition, value: unknown): boolean {
  return Array.isArray(value) && value.every((entry) => fields.fields.some((field) => field.id === entry))
}

function effectiveItems(schema: WideSchema, resolved: WideResolved) {
  const visible = allItems(resolved.sections)
  return allItems(schema.sections).map((item) => visible.find((entry) => entry.id === item.id) ?? item)
}

function validateLayoutValues(schema: WideSchema, resolved: WideResolved, where: string) {
  const items = effectiveItems(schema, resolved)
  const expected = [...items.map((item) => item.id), ...(schema.fields ? [schema.fields.id] : [])]
  for (const key of Object.keys(resolved.defaults)) {
    if (!expected.includes(key)) fail(`${where} has unknown key "${key}"`)
  }
  for (const item of items) {
    if (!(item.id in resolved.defaults)) fail(`${where} is missing "${item.id}"`)
    if (!isValidItemValue(item, resolved.defaults[item.id])) {
      fail(`${where} has an invalid value for "${item.id}"`)
    }
  }
  if (schema.fields) {
    if (!(schema.fields.id in resolved.defaults)) {
      fail(`${where} is missing "${schema.fields.id}"`)
    }
    const value = resolved.defaults[schema.fields.id]
    if (!isValidFieldsValue(schema.fields, value)) {
      fail(`${where} has an invalid value for "${schema.fields.id}"`)
    }
  }
}

function validateSchema(schema: WideSchema) {
  const items = allItems(schema.sections)
  const fieldIds = schema.fields?.fields.map((field) => field.id) ?? []
  const valueKeys = [...items.map((item) => item.id), ...(schema.fields ? [schema.fields.id] : [])]
  const seen = new Set<string>()
  for (const id of valueKeys) {
    if (id === RESERVED_ID) fail(`"${RESERVED_ID}" is reserved and cannot be an id`)
    if (seen.has(id)) fail(`duplicate id "${id}"`)
    seen.add(id)
  }

  const modeIds = modeIdsOf(schema)
  if (schema.modes && schema.modes.length === 0) fail('modes must not be empty')

  const layoutModes = new Set<string>()
  for (const override of schema.layouts ?? []) {
    if (!modeIds.includes(override.layout)) {
      fail(`layout "${override.layout}" is not a mode`)
    }
    if (layoutModes.has(override.layout)) {
      fail(`layout "${override.layout}" is declared twice`)
    }
    layoutModes.add(override.layout)
    for (const sectionId of override.sections ?? []) {
      if (!schema.sections.some((section) => section.id === sectionId)) {
        fail(`layout "${override.layout}" cites missing section "${sectionId}"`)
      }
    }
    for (const [itemId, itemOverride] of Object.entries(override.items ?? {})) {
      const item = items.find((entry) => entry.id === itemId)
      if (!item) fail(`layout "${override.layout}" cites missing item "${itemId}"`)
      const known = item.kind === 'toggle' ? undefined : item.options
      for (const option of itemOverride.options ?? []) {
        if (!known?.some((entry) => entry.value === option)) {
          fail(`layout "${override.layout}" cites missing option "${option}" of "${itemId}"`)
        }
      }
    }
    for (const fieldId of override.fields ?? []) {
      if (!fieldIds.includes(fieldId)) {
        fail(`layout "${override.layout}" cites missing field "${fieldId}"`)
      }
    }
    for (const key of Object.keys(override.defaults ?? {})) {
      if (!valueKeys.includes(key)) {
        fail(`layout "${override.layout}" sets defaults for unknown key "${key}"`)
      }
    }
  }

  if (!schema.modes) {
    validateLayoutValues(schema, resolveLayoutWide(schema, undefined), 'defaults')
    return
  }
  const defaultMode = schema.defaults.mode
  if (typeof defaultMode !== 'string' || !modeIds.includes(defaultMode)) {
    fail('defaults.mode is not a mode')
  }
  const layouts = schema.defaults.layouts
  for (const mode of modeIds) {
    if (!isJsonRecord(layouts) || !isJsonRecord(layouts[mode])) {
      fail(`defaults.layouts is missing "${mode}"`)
    }
    validateLayoutValues(schema, resolveLayoutWide(schema, mode), `defaults.layouts.${mode}`)
  }
}

function sameValue(a: JsonValue | undefined, b: JsonValue | undefined) {
  if (Array.isArray(a) && Array.isArray(b)) {
    const left = a.map((entry) => JSON.stringify(entry)).sort()
    const right = b.map((entry) => JSON.stringify(entry)).sort()
    return left.length === right.length && left.every((entry, i) => entry === right[i])
  }
  return a === b
}

function readLayout(schema: WideSchema, value: JsonRecord) {
  if (!schema.modes) return { mode: undefined, values: value }
  const mode =
    typeof value.mode === 'string' && modeIdsOf(schema).includes(value.mode) ? value.mode : defaultModeOf(schema)
  const layouts = value.layouts
  const current = mode !== undefined && isJsonRecord(layouts) ? layouts[mode] : undefined
  return {
    mode,
    values: isJsonRecord(current) ? current : resolveLayoutWide(schema, mode).defaults,
  }
}

function writeLayout(schema: WideSchema, value: JsonRecord, mode: string | undefined, values: JsonRecord): JsonRecord {
  if (!schema.modes || mode === undefined) return values
  const layouts = isJsonRecord(value.layouts) ? value.layouts : {}
  return { ...value, layouts: { ...layouts, [mode]: values } }
}

function filterItems(resolved: WideResolved) {
  return allItems(resolved.sections).filter((item) => item.countsAsFilter)
}

function sanitizeLayout(schema: WideSchema, raw: unknown, resolved: WideResolved): JsonRecord {
  const result: { [key: string]: JsonValue } = { ...resolved.defaults }
  if (!isJsonRecord(raw)) return result
  for (const item of effectiveItems(schema, resolved)) {
    const saved = raw[item.id]
    if (saved !== undefined && isValidItemValue(item, saved)) result[item.id] = saved
  }
  if (schema.fields && schema.fields.id in raw) {
    const saved = raw[schema.fields.id]
    if (saved !== undefined && isValidFieldsValue(schema.fields, saved)) result[schema.fields.id] = saved
  }
  return result
}

function sanitizeValue(schema: WideSchema, raw: unknown): JsonRecord {
  if (!schema.modes) {
    return sanitizeLayout(schema, raw, resolveLayoutWide(schema, undefined))
  }
  const source = isJsonRecord(raw) ? raw : {}
  const modeIds = modeIdsOf(schema)
  const mode = typeof source.mode === 'string' && modeIds.includes(source.mode) ? source.mode : defaultModeOf(schema)
  const savedLayouts = isJsonRecord(source.layouts) ? source.layouts : {}
  const layouts = Object.fromEntries(
    modeIds.map((id) => [id, sanitizeLayout(schema, savedLayouts[id], resolveLayoutWide(schema, id))]),
  )
  return { mode: mode ?? '', layouts }
}

/** Reads a typed value as a plain record; anything that is not an object gives an empty record. */
export function toValueRecord(value: unknown): Readonly<Record<string, unknown>> {
  return asRecord(value)
}

/** Gives a plain record back its schema value type; the record must come from `toValueRecord` or from the schema functions. */
export function fromValueRecord<S extends AnyViewSettingsSchema>(
  schema: S,
  record: Readonly<Record<string, unknown>>,
): ViewSettingsValue<S>
export function fromValueRecord(_schema: WideSchema, record: Readonly<Record<string, unknown>>): unknown {
  return record
}

/** Validates a schema and returns it, throwing on the first problem found. */
export function defineViewSettings<const D extends ViewSettingsDefinition>(
  schema: D & {
    readonly defaults: ViewSettingsValue<D>
    readonly layouts?: readonly ViewSettingsLayoutOverride<D>[]
  },
): ViewSettingsSchema<D>
export function defineViewSettings(schema: WideSchema): WideSchema {
  validateSchema(schema)
  return schema
}

/** Applies the layout override of a mode to the base schema, hiding the items the layout hides. */
export function resolveViewSettingsLayout<S extends AnyViewSettingsSchema>(
  schema: S,
  mode?: ModeValueOf<S>,
): ResolvedViewSettings<S>
export function resolveViewSettingsLayout(schema: WideSchema, mode?: unknown): unknown {
  return resolveLayoutWide(schema, asMode(mode))
}

function defaultValueWide(schema: WideSchema, mode?: string): JsonRecord {
  if (!schema.modes) return resolveLayoutWide(schema, undefined).defaults
  const layouts = Object.fromEntries(modeIdsOf(schema).map((id) => [id, resolveLayoutWide(schema, id).defaults]))
  return { mode: mode ?? defaultModeOf(schema) ?? '', layouts }
}

/** Returns the starting value of a schema, with every layout at its own defaults. */
export function defaultViewSettingsValue<S extends AnyViewSettingsSchema>(
  schema: S,
  mode?: ModeValueOf<S>,
): ViewSettingsValue<S>
export function defaultViewSettingsValue(schema: WideSchema, mode?: unknown): unknown {
  return defaultValueWide(schema, asMode(mode))
}

/** Counts the visible filter items of the current layout whose value differs from the layout default. */
export function countActiveFilters<S extends AnyViewSettingsSchema>(schema: S, value: ViewSettingsValue<S>): number
export function countActiveFilters(schema: WideSchema, value: unknown): number {
  const { mode, values } = readLayout(schema, asRecord(value))
  const resolved = resolveLayoutWide(schema, mode)
  return filterItems(resolved).filter((item) => !sameValue(values[item.id], resolved.defaults[item.id])).length
}

/** Returns true when an item or the fields of the current layout differ from that layout's defaults; the mode does not count. */
export function isViewSettingsModified<S extends AnyViewSettingsSchema>(schema: S, value: ViewSettingsValue<S>): boolean
export function isViewSettingsModified(schema: WideSchema, value: unknown): boolean {
  const { mode, values } = readLayout(schema, asRecord(value))
  const resolved = resolveLayoutWide(schema, mode)
  return Object.keys(resolved.defaults).some((key) => !sameValue(values[key], resolved.defaults[key]))
}

/** Puts the visible filter items of the current layout back at their defaults and leaves everything else as it was. */
export function clearViewSettingsFilters<S extends AnyViewSettingsSchema>(
  schema: S,
  value: ViewSettingsValue<S>,
): ViewSettingsValue<S>
export function clearViewSettingsFilters(schema: WideSchema, value: unknown): unknown {
  const record = asRecord(value)
  const { mode, values } = readLayout(schema, record)
  const resolved = resolveLayoutWide(schema, mode)
  const cleared: { [key: string]: JsonValue } = { ...values }
  for (const item of filterItems(resolved)) {
    const fallback = resolved.defaults[item.id]
    if (fallback !== undefined) cleared[item.id] = fallback
  }
  return writeLayout(schema, record, mode, cleared)
}

/**
 * Puts the current layout back at its own defaults and keeps the mode and the other layouts as they were.
 * @param value The value to reset; without it, the starting value of the schema.
 */
export function resetViewSettings<S extends AnyViewSettingsSchema>(
  schema: S,
  value?: ViewSettingsValue<S>,
): ViewSettingsValue<S>
export function resetViewSettings(schema: WideSchema, current?: unknown): unknown {
  if (current === undefined) return defaultValueWide(schema)
  const record = asRecord(current)
  const { mode } = readLayout(schema, record)
  return writeLayout(schema, record, mode, resolveLayoutWide(schema, mode).defaults)
}

/** Wraps a value with the schema version so it can be stored. */
export function snapshotViewSettings<S extends AnyViewSettingsSchema>(
  schema: S,
  value: ViewSettingsValue<S>,
): ViewSettingsSnapshot
export function snapshotViewSettings(schema: WideSchema, value: unknown): ViewSettingsSnapshot {
  return { version: schema.version, value: asRecord(value) }
}

/**
 * Reads a stored snapshot into a valid value without ever throwing.
 * @param migrations Functions keyed by the version they migrate from, each producing the next version.
 */
export function restoreViewSettings<S extends AnyViewSettingsSchema>(
  schema: S,
  snapshot: unknown,
  migrations?: ViewSettingsMigrations,
): ViewSettingsValue<S>
export function restoreViewSettings(
  schema: WideSchema,
  snapshot: unknown,
  migrations?: ViewSettingsMigrations,
): unknown {
  try {
    if (!isJsonRecord(snapshot)) return defaultValueWide(schema)
    const { version, value } = snapshot
    if (typeof version !== 'number' || !Number.isFinite(version)) {
      return defaultValueWide(schema)
    }
    if (version > schema.version || !isJsonRecord(value)) {
      return defaultValueWide(schema)
    }
    let migrated: JsonRecord = value
    for (let from = version; from < schema.version; from++) {
      const migrate = migrations?.[from]
      if (migrate) migrated = migrate(migrated)
    }
    return sanitizeValue(schema, migrated)
  } catch {
    return defaultValueWide(schema)
  }
}
