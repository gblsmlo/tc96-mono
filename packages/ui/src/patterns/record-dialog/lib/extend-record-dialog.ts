import {
  defineRecordDialog,
  type RecordDialogDefinition,
  type RecordDialogGroup,
  type RecordDialogHeadlineFields,
  type RecordDialogMoneyTitleField,
  type RecordDialogProperty,
  type RecordDialogSchema,
  type RecordDialogTextField,
  type RecordDialogTexts,
} from './record-dialog-schema'

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never

export type RecordDialogPropertyPatch = Partial<DistributiveOmit<RecordDialogProperty, 'id' | 'kind'>>

export interface RecordDialogExtension<
  A extends readonly RecordDialogProperty[] = readonly RecordDialogProperty[],
  R extends string = string,
> {
  readonly add?: {
    readonly properties?: A
    /** The step that receives the added properties no added group lists; defaults to the last step with properties. */
    readonly group?: string
    /** New steps, placed after the schema's steps and before a closing step with no properties (a preview). */
    readonly groups?: readonly RecordDialogGroup[]
  }
  readonly change?: {
    readonly defaults?: readonly string[]
    readonly groups?: readonly RecordDialogGroup[]
    readonly headline?: Partial<RecordDialogHeadlineFields>
    readonly properties?: { readonly [id: string]: RecordDialogPropertyPatch }
    readonly texts?: Partial<RecordDialogTexts>
  }
  readonly remove?: { readonly properties?: readonly R[] }
}

type WithChangeableText<P> = P extends unknown
  ? Omit<P, 'label' | 'placeholder'> & {
      readonly label: string
      readonly placeholder?: string
    }
  : never

type HeadlineOf<D> = D extends {
  readonly headline: {
    readonly title: {
      readonly kind: 'money'
      readonly id: infer Id extends string
    }
  }
}
  ? {
      readonly headline: RecordDialogHeadlineFields & {
        readonly title: RecordDialogMoneyTitleField & { readonly id: Id }
      } & (D extends {
          readonly headline: { readonly description: RecordDialogTextField }
        }
          ? { readonly description: RecordDialogTextField }
          : unknown)
    }
  : D extends { readonly headline: RecordDialogHeadlineFields }
    ? { readonly headline: RecordDialogHeadlineFields }
    : Record<never, never>

export type RecordDialogExtended<
  D extends RecordDialogDefinition,
  A extends readonly RecordDialogProperty[],
  R extends string,
> = RecordDialogSchema<
  Omit<D, 'defaults' | 'headline' | 'properties' | 'texts'> &
    HeadlineOf<D> & {
      readonly defaults: readonly string[]
      readonly properties: readonly (
        WithChangeableText<Exclude<D['properties'][number], { readonly id: R }>> | A[number]
      )[]
      readonly texts: RecordDialogTexts
    }
>

function groupsAfter(
  groups: readonly RecordDialogGroup[] | undefined,
  removed: ReadonlySet<string>,
  add: RecordDialogExtension['add'],
): readonly RecordDialogGroup[] | undefined {
  if (!groups) return undefined
  const inNewGroups = new Set((add?.groups ?? []).flatMap((group) => group.properties))
  const loose = (add?.properties ?? []).map((property) => property.id).filter((id) => !inNewGroups.has(id))
  const kept = groups
    .map((group) => ({
      ...group,
      properties: group.properties.filter((id) => !removed.has(id)),
    }))
    .filter((group, index) => group.properties.length > 0 || groups[index]?.properties.length === 0)
  const preview = kept.at(-1)?.properties.length === 0 ? kept.at(-1) : undefined
  const steps = preview ? kept.slice(0, -1) : kept
  if (add?.group !== undefined && !steps.some(({ id }) => id === add.group)) {
    throw new Error(`extendRecordDialog: group "${add.group}" is not a step`)
  }
  const target = add?.group ?? steps.at(-1)?.id
  return [
    ...steps.map((group) =>
      group.id === target && loose.length > 0 ? { ...group, properties: [...group.properties, ...loose] } : group,
    ),
    ...(add?.groups ?? []),
    ...(preview ? [preview] : []),
  ]
}

export function extendRecordDialog<
  const D extends RecordDialogDefinition,
  const A extends readonly RecordDialogProperty[] = readonly [],
  const R extends string = never,
>(schema: D, extension: RecordDialogExtension<A, R>): RecordDialogExtended<D, A, R> {
  const { add, change, remove } = extension
  const removed = new Set<string>(remove?.properties ?? [])
  const ids = new Set(schema.properties.map((property) => property.id))
  for (const id of removed) {
    if (!ids.has(id)) {
      throw new Error(`extendRecordDialog: remove "${id}" is not a property`)
    }
  }
  for (const id of Object.keys(change?.properties ?? {})) {
    if (!ids.has(id) || removed.has(id)) {
      throw new Error(`extendRecordDialog: change "${id}" is not a property`)
    }
  }
  const properties = [
    ...schema.properties
      .filter((property) => !removed.has(property.id))
      .map((property) => {
        const patch = change?.properties?.[property.id]
        return patch ? { ...property, ...patch } : property
      }),
    ...(add?.properties ?? []),
  ] as readonly RecordDialogProperty[]
  const headline = schema.headline && change?.headline ? { ...schema.headline, ...change.headline } : schema.headline
  const groups = change?.groups ?? groupsAfter(schema.groups, removed, add)
  return defineRecordDialog({
    ...schema,
    ...(headline ? { headline } : {}),
    ...(groups ? { groups } : {}),
    defaults: change?.defaults ?? schema.defaults.filter((id) => !removed.has(id)),
    properties,
    texts: { ...schema.texts, ...change?.texts },
  }) as unknown as RecordDialogExtended<D, A, R>
}
