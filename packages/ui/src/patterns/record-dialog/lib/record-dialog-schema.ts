import type { PropertyIconKey } from '@tc96/ui/vocabulary'
import {
  defaultRecordPropertiesValue,
  defineRecordProperties,
  type RecordPropertiesValue,
  type RecordProperty,
  selectRecordProperties,
} from '../../properties/lib/record-properties-schema'
import type { RecordPropertyIssue } from '../../properties/lib/record-property-rules'
import type { PropertyVariant } from '../../properties/shared/property-surface'

type WithVocabularyIcon<P> = P extends RecordProperty ? Omit<P, 'icon'> & { readonly icon?: PropertyIconKey } : never

export type RecordDialogProperty = WithVocabularyIcon<RecordProperty>

export interface RecordDialogTextField {
  readonly label: string
  readonly placeholder?: string
}

export interface RecordDialogTitleField extends RecordDialogTextField {
  readonly kind?: 'text'
  readonly required?: boolean
}

export interface RecordDialogMoneyTitleField extends RecordDialogTextField {
  readonly kind: 'money'
  readonly id: string
  readonly currency?: string
  readonly min?: number
  readonly max?: number
  readonly required?: boolean
}

export interface RecordDialogHeadlineFields {
  readonly title: RecordDialogMoneyTitleField | RecordDialogTitleField
  readonly description?: RecordDialogTextField
}

export interface RecordDialogGroup {
  readonly id: string
  readonly label: string
  readonly properties: readonly string[]
}

export interface RecordDialogTexts {
  readonly title: string
  readonly submit: string
  readonly next?: string
  readonly previous?: string
  readonly stepCount?: string
  readonly issues?: Partial<Record<RecordPropertyIssue, string>>
  readonly description?: string
  readonly moreProperties?: string
  readonly submitting?: string
  readonly cancel?: string
  readonly createMore?: string
  readonly titleRequired?: string
  readonly saveFailed?: string
  readonly discardTitle?: string
  readonly discardDescription?: string
  readonly discardConfirm?: string
  readonly discardCancel?: string
}

export interface RecordDialogDefinition {
  readonly key: string
  readonly headline?: RecordDialogHeadlineFields
  readonly properties: readonly RecordDialogProperty[]
  readonly defaults: readonly string[]
  readonly groups?: readonly RecordDialogGroup[]
  readonly createMore?: boolean
  readonly texts: RecordDialogTexts
  readonly variant?: PropertyVariant
}

declare const recordDialogSchemaBrand: unique symbol

export type RecordDialogSchema<D extends RecordDialogDefinition = RecordDialogDefinition> = D & {
  readonly [recordDialogSchemaBrand]?: true
}

export type RecordDialogHeadlineValue = {
  readonly title: string
  readonly description: string
}

type RecordDialogDescriptionValueOf<D> = D extends {
  readonly headline: { readonly description: RecordDialogTextField }
}
  ? { readonly description: string }
  : Record<never, never>

type RecordDialogHeadlineValueOf<D> = D extends {
  readonly headline: {
    readonly title: {
      readonly kind: 'money'
      readonly id: infer Id extends string
    }
  }
}
  ? { readonly [K in Id]: number | null } & RecordDialogDescriptionValueOf<D>
  : D extends { readonly headline: RecordDialogHeadlineFields }
    ? RecordDialogHeadlineValue
    : Record<never, never>

export type RecordDialogValue<D> = RecordDialogHeadlineValueOf<D> & RecordPropertiesValue<D>

const headlineFields = ['title', 'description'] as const

function fail(message: string): never {
  throw new Error(`defineRecordDialog: ${message}`)
}

function validateGroups(schema: RecordDialogDefinition, groups: readonly RecordDialogGroup[]) {
  if (groups.length === 0) fail('groups is empty')
  if (groups.length > 1 && !(schema.texts.next && schema.texts.previous)) {
    fail('groups need texts.next and texts.previous')
  }
  const ids = new Set(schema.properties.map((property) => property.id))
  const groupIds = new Set<string>()
  const placed = new Set<string>()
  for (const [index, group] of groups.entries()) {
    if (groupIds.has(group.id)) fail(`duplicate group "${group.id}"`)
    groupIds.add(group.id)
    if (group.properties.length === 0 && index < groups.length - 1) {
      fail(`group "${group.id}" is empty and not the last`)
    }
    for (const id of group.properties) {
      if (!ids.has(id)) fail(`group "${group.id}" lists "${id}", not a property`)
      if (placed.has(id)) fail(`"${id}" is in more than one group`)
      placed.add(id)
    }
  }
  for (const id of ids) {
    if (!placed.has(id)) fail(`"${id}" is in no group`)
  }
}

function validate(schema: RecordDialogDefinition) {
  if (schema.key === '') fail('empty key')
  if (schema.createMore && !schema.texts.createMore) {
    fail('createMore needs texts.createMore')
  }
  const { discardCancel, discardConfirm, discardTitle } = schema.texts
  if ((discardTitle || discardConfirm || discardCancel) && !(discardTitle && discardConfirm && discardCancel)) {
    fail('a discard confirmation needs discardTitle, discardConfirm and discardCancel')
  }
  if (!schema.groups && schema.properties.length > schema.defaults.length && !schema.texts.moreProperties) {
    fail('properties outside defaults need texts.moreProperties')
  }
  if (schema.groups) validateGroups(schema, schema.groups)
  const title = schema.headline?.title
  const amountId = title?.kind === 'money' ? title.id : null
  if (amountId !== null && (headlineFields as readonly string[]).includes(amountId)) {
    fail(`the money title "${amountId}" is a headline field`)
  }
  for (const property of schema.properties) {
    if ((headlineFields as readonly string[]).includes(property.id)) {
      fail(`"${property.id}" is a headline field`)
    }
    if (property.id === amountId) {
      fail(`"${property.id}" is the money title`)
    }
  }
  try {
    defineRecordProperties({ properties: schema.properties })
  } catch (error) {
    fail(String(error instanceof Error ? error.message : error).replace(/^defineRecordProperties: /, ''))
  }
  const ids = new Set(schema.properties.map((property) => property.id))
  const seen = new Set<string>()
  for (const id of schema.defaults) {
    if (!ids.has(id)) fail(`default "${id}" is not a property`)
    if (seen.has(id)) fail(`duplicate default "${id}"`)
    seen.add(id)
  }
}

export function defineRecordDialog<const D extends RecordDialogDefinition>(schema: D): RecordDialogSchema<D> {
  validate(schema)
  return schema
}

export function defaultRecordDialogValue<D extends RecordDialogDefinition>(schema: D): RecordDialogValue<D> {
  return {
    ...defaultRecordPropertiesValue({ properties: schema.properties }),
    ...(schema.headline ? headlineDefaults(schema.headline) : {}),
  } as RecordDialogValue<D>
}

function headlineDefaults(headline: RecordDialogHeadlineFields): Record<string, string | null> {
  if (headline.title.kind !== 'money') return { description: '', title: '' }
  return {
    [headline.title.id]: null,
    ...(headline.description ? { description: '' } : {}),
  }
}

export function recordDialogTitleProperty(
  headline: RecordDialogHeadlineFields | undefined,
): RecordDialogProperty | null {
  const title = headline?.title
  if (title?.kind !== 'money') return null
  return {
    currency: title.currency,
    id: title.id,
    kind: 'money',
    label: title.label,
    max: title.max,
    min: title.min,
    placeholder: title.placeholder,
    required: title.required,
  }
}

export function visibleRecordDialogProperties(
  schema: RecordDialogDefinition,
  visible?: readonly string[],
): readonly RecordDialogProperty[] {
  return selectRecordProperties(
    { properties: schema.properties },
    visible ?? schema.defaults,
  ) as readonly RecordDialogProperty[]
}

export function toggleRecordDialogProperty<Id extends string>(
  visible: readonly Id[],
  id: Id,
  shown: boolean,
): readonly Id[] {
  if (!shown) return visible.filter((item) => item !== id)
  return visible.includes(id) ? visible : [...visible, id]
}

export function recordDialogSteps(schema: RecordDialogDefinition): readonly RecordDialogGroup[] {
  return schema.groups ?? []
}

export function recordDialogStepProperties(
  schema: RecordDialogDefinition,
  group: RecordDialogGroup,
): readonly RecordDialogProperty[] {
  return group.properties.flatMap((id) => schema.properties.filter((property) => property.id === id))
}

export function formatRecordDialogStepCount(template: string, current: number, total: number): string {
  return template.replace('{current}', String(current)).replace('{total}', String(total))
}

export function recordDialogMenuProperties(
  schema: RecordDialogDefinition,
  visible?: readonly string[],
): readonly RecordDialogProperty[] {
  const shown = visibleRecordDialogProperties(schema, visible)
  return [...shown, ...schema.properties.filter((property) => !shown.includes(property))]
}
