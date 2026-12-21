export type RecordGroupIconName = string

export type RecordGroupTone = 'danger' | 'info' | 'neutral' | 'success' | 'warning'

export interface RecordGroupAppearance {
  readonly kind: 'priority' | 'status'
  readonly value: string
}

export interface RecordGroupSchemaOption<V extends string = string> {
  readonly value: V
  readonly label: string
  readonly icon?: RecordGroupIconName
  readonly appearance?: RecordGroupAppearance
  readonly fallback?: string
  readonly imageUrl?: string
  readonly supportingLabel?: string
}

interface RecordGroupFieldBase {
  readonly id: string
  readonly label: string
  readonly icon?: RecordGroupIconName
  readonly placeholder?: string
  readonly readOnly?: boolean
}

interface RecordGroupFieldWithOptions extends RecordGroupFieldBase {
  readonly options?: readonly RecordGroupSchemaOption[]
}

export interface RecordGroupSelectField extends RecordGroupFieldWithOptions {
  readonly kind: 'select'
  readonly allowEmpty?: boolean
}

export interface RecordGroupPersonField extends RecordGroupFieldWithOptions {
  readonly kind: 'person'
  readonly display?: 'avatar' | 'full'
}

export interface RecordGroupPeopleField extends RecordGroupFieldWithOptions {
  readonly kind: 'people'
  readonly display?: 'chips' | 'stack'
}

export interface RecordGroupCountLabel {
  readonly one: string
  readonly other: string
}

export interface RecordGroupTagsField extends RecordGroupFieldWithOptions {
  readonly kind: 'tags'
  readonly display?: 'chips' | 'count'
  readonly countLabel?: RecordGroupCountLabel
}

export interface RecordGroupDateField extends RecordGroupFieldBase {
  readonly kind: 'date'
  readonly allowClear?: boolean
}

export interface RecordGroupTextField extends RecordGroupFieldBase {
  readonly kind: 'text'
  readonly copyable?: boolean
}

export interface RecordGroupBadgeField extends RecordGroupFieldBase {
  readonly kind: 'badge'
}

export interface RecordGroupDateTimeField extends RecordGroupFieldBase {
  readonly kind: 'dateTime'
}

export interface RecordGroupScheduleField extends RecordGroupFieldBase {
  readonly kind: 'schedule'
}

export type RecordGroupField =
  | RecordGroupBadgeField
  | RecordGroupDateField
  | RecordGroupDateTimeField
  | RecordGroupPeopleField
  | RecordGroupPersonField
  | RecordGroupScheduleField
  | RecordGroupSelectField
  | RecordGroupTagsField
  | RecordGroupTextField

export type RecordGroupFieldKind = RecordGroupField['kind']

export interface RecordGroupMetricDefinition {
  readonly id: string
  readonly label: string
  readonly icon?: RecordGroupIconName
}

export interface RecordGroupAddItemDefinition {
  readonly id: string
  readonly label: string
  readonly icon?: RecordGroupIconName
}

export interface RecordGroupAddSeparatorDefinition {
  readonly type: 'separator'
}

export interface RecordGroupItemActionDefinition {
  readonly id: string
  readonly label: string
  readonly icon?: RecordGroupIconName
  readonly destructive?: boolean
}

export interface RecordGroupFilterDefinition {
  readonly id: string
  readonly label: string
  readonly allLabel?: string
  readonly options: readonly RecordGroupSchemaOption[]
}

export interface RecordGroupSchemaLabels {
  readonly add?: string
  readonly clearFilters?: string
  readonly empty?: string
  readonly filter?: string
  readonly filters?: string
  readonly itemActions?: string
  readonly loading?: string
  readonly noMatches?: string
  readonly sort?: string
  readonly viewAll?: string
}

interface RecordGroupDefinitionBase {
  readonly title: string
  readonly labels?: RecordGroupSchemaLabels
  readonly add?: {
    readonly items?: readonly (RecordGroupAddItemDefinition | RecordGroupAddSeparatorDefinition)[]
  }
  readonly filters?: readonly RecordGroupFilterDefinition[]
  readonly sortOptions?: readonly RecordGroupSchemaOption[]
}

export interface RecordGroupFieldsDefinition extends RecordGroupDefinitionBase {
  readonly display: 'fields'
  readonly align?: 'between' | 'start'
  readonly fields: readonly RecordGroupField[]
}

export interface RecordGroupListDefinition extends RecordGroupDefinitionBase {
  readonly display: 'list'
  readonly icon?: RecordGroupIconName
  readonly actions?: readonly RecordGroupItemActionDefinition[]
}

export interface RecordGroupMetricsDefinition extends RecordGroupDefinitionBase {
  readonly display: 'metrics'
  readonly columns?: 1 | 2
  readonly metrics: readonly RecordGroupMetricDefinition[]
}

export type RecordGroupDefinition =
  RecordGroupFieldsDefinition | RecordGroupListDefinition | RecordGroupMetricsDefinition

export type RecordGroupDisplay = RecordGroupDefinition['display']

declare const recordGroupSchemaBrand: unique symbol

export type RecordGroupSchema<D extends RecordGroupDefinition = RecordGroupDefinition> = D & {
  readonly [recordGroupSchemaBrand]?: true
}

export interface RecordGroupBadgeValue {
  readonly label: string
  readonly tone?: RecordGroupTone
  readonly text?: string
}

export interface RecordGroupScheduleValue {
  readonly day: string | null
  readonly allDay?: boolean
  readonly startTime?: string
  readonly endTime?: string
}

export interface RecordGroupListItem {
  readonly id: string
  readonly title: string
  readonly text?: string
  readonly icon?: RecordGroupIconName
  readonly tone?: RecordGroupTone
  readonly badge?: { readonly label: string; readonly tone?: RecordGroupTone }
  readonly href?: string
  readonly actions?: readonly string[]
}

export interface RecordGroupMetricValue {
  readonly value: number | string
  readonly target?: string
  readonly progress?: number
}

type OptionValueOf<F> = F extends {
  readonly options: readonly { readonly value: infer V }[]
}
  ? V
  : string

export type RecordGroupFieldValueOf<F> = F extends { readonly kind: 'badge' }
  ? RecordGroupBadgeValue | null
  : F extends { readonly kind: 'schedule' }
    ? RecordGroupScheduleValue | null
    : F extends { readonly kind: 'people' | 'tags' }
      ? readonly OptionValueOf<F>[]
      : F extends { readonly kind: 'person' | 'select' }
        ? OptionValueOf<F> | null
        : string | null

type FieldsOf<D> = D extends { readonly fields: readonly (infer F)[] } ? F : never

type MetricsOf<D> = D extends { readonly metrics: readonly (infer M)[] } ? M : never

export type RecordGroupFieldIdOf<D> =
  FieldsOf<D> extends infer F ? (F extends { readonly id: infer Id extends string } ? Id : never) : never

export type RecordGroupFieldsValue<D> = {
  readonly [
    F in FieldsOf<D> as F extends {
      readonly id: infer Id extends string
    }
      ? Id
      : never
  ]?: RecordGroupFieldValueOf<F>
}

export type RecordGroupMetricsValue<D> = {
  readonly [
    M in MetricsOf<D> as M extends {
      readonly id: infer Id extends string
    }
      ? Id
      : never
  ]?: RecordGroupMetricValue
}

export type RecordGroupValue<D> = D extends { readonly display: 'fields' }
  ? RecordGroupFieldsValue<D>
  : D extends { readonly display: 'metrics' }
    ? RecordGroupMetricsValue<D>
    : readonly RecordGroupListItem[]

export type RecordGroupRawFieldValue =
  RecordGroupBadgeValue | RecordGroupScheduleValue | string | null | readonly string[]

function fail(message: string): never {
  throw new Error(`defineRecordGroup: ${message}`)
}

function assertUnique(ids: readonly string[], what: string) {
  const seen = new Set<string>()
  for (const id of ids) {
    if (id === '') fail(`a ${what} has an empty id`)
    if (seen.has(id)) fail(`duplicate ${what} "${id}"`)
    seen.add(id)
  }
}

function validate(schema: RecordGroupDefinition) {
  if (schema.display === 'fields') {
    assertUnique(
      schema.fields.map((field) => field.id),
      'field',
    )
    for (const field of schema.fields) {
      if ('options' in field && field.options) {
        assertUnique(
          field.options.map((option) => option.value),
          `option of "${field.id}"`,
        )
      }
    }
  }
  if (schema.display === 'list') {
    assertUnique(
      (schema.actions ?? []).map((action) => action.id),
      'item action',
    )
  }
  if (schema.display === 'metrics') {
    assertUnique(
      schema.metrics.map((metric) => metric.id),
      'metric',
    )
  }
  assertUnique(
    (schema.filters ?? []).map((filter) => filter.id),
    'filter',
  )
  assertUnique(
    (schema.add?.items ?? []).flatMap((item) => ('type' in item ? [] : [item.id])),
    'add item',
  )
}

export function defineRecordGroup<const D extends RecordGroupDefinition>(schema: D): RecordGroupSchema<D> {
  validate(schema)
  return schema
}

export function countRecordGroupValue(schema: RecordGroupDefinition, value: unknown): number {
  if (schema.display === 'list') {
    return Array.isArray(value) ? value.length : 0
  }
  const record = (value ?? {}) as Readonly<Record<string, unknown>>
  const ids =
    schema.display === 'fields' ? schema.fields.map((field) => field.id) : schema.metrics.map((metric) => metric.id)
  return ids.filter((id) => record[id] !== undefined).length
}
