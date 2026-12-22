import type { CollectionDensity, CollectionLayout } from './layout'

export type { CollectionDensity } from './layout'

declare const collectionTypeMark: unique symbol

export interface CollectionType<T> {
  readonly [collectionTypeMark]?: T
}

export type CollectionActionScope = 'row' | 'selection'
export type CollectionSortDirection = 'asc' | 'desc'
export type CollectionFilterValue = string | readonly string[]
export type CollectionWhen = { readonly [field: string]: boolean }

export type CollectionOptionsInput =
  | readonly string[]
  | string
  | {
      readonly by: string
      readonly map: { readonly [parent: string]: readonly string[] }
    }

export interface CollectionRecordInput {
  readonly type: CollectionType<unknown>
  readonly key: string
  readonly label: string
  readonly openWhen?: CollectionWhen
  /** Records that pass stay under the table header while the other rows scroll; drawn by the `datatable` layout only. */
  readonly stickyWhen?: CollectionWhen
  readonly subRecords?: {
    readonly field: string
    readonly hideable?: boolean
    readonly completed?: string
    readonly create?: { readonly fields: readonly { readonly id: string }[] }
  }
}

export interface CollectionColumnInput {
  readonly id: string
  readonly size?: number
  readonly grow?: boolean
  readonly headerHidden?: boolean
  readonly align?: 'end' | 'start'
  readonly sort?: string
  readonly hideable?: boolean
  readonly loading?: 'avatar' | 'badge' | 'control' | 'none' | 'text' | 'title'
  readonly icon?: string
}

export interface CollectionFilterInput {
  readonly options: CollectionOptionsInput
  readonly multiple?: boolean
  readonly icon?: string
}

export interface CollectionGroupingInput {
  readonly field: string
  readonly options: CollectionOptionsInput
  readonly movable?: boolean
  readonly moveWhen?: CollectionWhen
}

interface CollectionActionBase {
  readonly icon?: string
  readonly menu?: 'more'
  readonly tone?: 'destructive'
  readonly when?: CollectionWhen
  readonly choices?: CollectionOptionsInput
}

export type CollectionActionInput =
  | (CollectionActionBase & { readonly on: 'row'; readonly max?: never })
  | (CollectionActionBase & {
      readonly on: 'selection' | readonly CollectionActionScope[]
      readonly max?: number
    })

export interface CollectionListFieldInput {
  readonly id: string
  readonly width?: string
}

export interface CollectionListLayoutInput {
  readonly fields: readonly CollectionListFieldInput[]
}

export interface CollectionKanbanFieldInput {
  readonly id: string
  readonly interactive?: boolean
}

export interface CollectionKanbanLayoutInput {
  readonly groupBy: string
  readonly fields?: readonly CollectionKanbanFieldInput[]
}

export interface CollectionLayoutsInput {
  readonly calendar?: true
  readonly datagrid?: true
  readonly datatable?: true
  readonly gallery?: true
  readonly kanban?: CollectionKanbanLayoutInput
  readonly list?: true | CollectionListLayoutInput
}

export interface CollectionSavedViewTexts {
  readonly create: string
  readonly delete: string
  readonly duplicate: string
  readonly empty: string
  readonly modified: string
  readonly options: string
  readonly rename: string
  readonly savedViews: string
  readonly search: string
  readonly searchPlaceholder: string
  readonly update: string
}

export interface CollectionReorderTexts {
  readonly cancel: string
  readonly column: string
  readonly drop: string
  readonly handle: string
  readonly instructions: string
  readonly over: string
  readonly start: string
}

export interface CollectionPluralText {
  readonly one: string
  readonly other: string
}

export interface CollectionTexts {
  readonly actions: string
  readonly addSubRecord: string
  readonly anyValue: string
  readonly cancel: string
  readonly clearFilters: string
  readonly clearSelection: string
  readonly close: string
  readonly collapseGroup: string
  readonly collapseRecord: string
  readonly create: string
  readonly createSubRecord: string
  readonly createSubRecordOne: string
  readonly densities: { readonly [K in CollectionDensity]: string }
  readonly density: string
  readonly display: string
  readonly empty: string
  readonly emptyColumn: string
  readonly emptyFiltered: string
  readonly emptyGroup: string
  readonly errorDescription: string
  readonly errorTitle: string
  readonly expandGroup: string
  readonly expandRecord: string
  readonly filterCount: string
  readonly filters: string
  readonly firstPage: string
  readonly groupBy: string
  readonly lastPage: string
  readonly layouts: { readonly [L in CollectionLayout]: string }
  readonly loading: string
  readonly moreActions: string
  readonly newSubRecord: string
  readonly nextPage: string
  readonly noGroupValue: string
  readonly noGrouping: string
  readonly openRecord: string
  readonly organizeBy: string
  readonly pageRange: string
  readonly pageSize: string
  readonly pagination: string
  readonly previousPage: string
  readonly recordActions: string
  readonly reorder: CollectionReorderTexts
  readonly reset: string
  readonly retry: string
  readonly savePreference: string
  readonly savedViews: CollectionSavedViewTexts
  readonly selectAll: string
  readonly selectRecord: string
  readonly selectedCount: CollectionPluralText
  readonly selectionActions: string
  readonly showAllColumns: string
  readonly showSubRecords: string
  readonly sortBy: string
  readonly sortDescending: string
  readonly subRecordDescription: string
  readonly subRecordTitle: string
  readonly subRecordsOf: string
  readonly title?: string
  readonly toolbar: string
  readonly viewCount: CollectionPluralText
  readonly viewList: string
  readonly viewSubRecords: string
  readonly visibleColumns: string
}

export type CollectionTextsInput = {
  readonly [key: string]: string | CollectionTextsInput
}

export type CollectionLabelMap = { readonly [id: string]: string }

export interface CollectionLabelsInput {
  readonly columns: CollectionLabelMap
  readonly sorts?: CollectionLabelMap
  readonly filters?: CollectionLabelMap
  readonly options?: { readonly [filter: string]: CollectionLabelMap }
  readonly anyValue?: CollectionLabelMap
  readonly groupings?: CollectionLabelMap
  readonly actions?: CollectionLabelMap
  readonly views?: CollectionLabelMap
  readonly create?: CollectionLabelMap
}

export interface CollectionDefaultsInput {
  readonly layout?: CollectionLayout
  readonly view?: string | null
  readonly sort?: {
    readonly id: string
    readonly direction: CollectionSortDirection
  } | null
  readonly filters?: { readonly [filter: string]: CollectionFilterValue }
  readonly groupBy?: string | null
  readonly visibleColumns?: readonly string[]
  readonly density?: CollectionDensity
  readonly pageSize?: number
  readonly showSubRecords?: boolean
}

export interface CollectionDefinition {
  readonly key: string
  readonly record: CollectionRecordInput
  readonly layouts: CollectionLayoutsInput
  readonly columns: readonly CollectionColumnInput[]
  readonly views?: {
    readonly all?: boolean
    readonly items?: readonly string[]
    readonly saved?: boolean
  }
  readonly sorts?: readonly string[]
  readonly sortDirection?: boolean
  readonly filters?: { readonly [id: string]: CollectionFilterInput }
  readonly groupings?: { readonly [id: string]: CollectionGroupingInput }
  readonly groupLayouts?: readonly CollectionLayout[]
  readonly filterLayouts?: readonly CollectionLayout[]
  readonly actions?: { readonly [id: string]: CollectionActionInput }
  readonly edits?: readonly string[]
  readonly events?: { readonly [name: string]: CollectionType<unknown> }
  readonly create?: { readonly options?: readonly string[] }
  readonly pagination?: boolean
  readonly pageSizes?: readonly number[]
  readonly selection?: boolean
  readonly savePreference?: boolean
  readonly density?: boolean
  readonly reorder?: boolean
  readonly labels: CollectionLabelsInput
  readonly texts?: CollectionTextsInput
  readonly defaults?: CollectionDefaultsInput
}

export type ElementOf<T> = T extends readonly (infer E)[] ? E : never
export type IdsOfList<T> = ElementOf<T> extends infer I extends string ? I : never
export type KeysOf<D, K extends string> = D extends {
  readonly [P in K]?: infer M
}
  ? unknown extends M
    ? never
    : keyof M & string
  : never
export type ValuesOf<D, K extends string> = D extends {
  readonly [P in K]?: infer M
}
  ? unknown extends M
    ? never
    : M[keyof M]
  : never
export type StringMember<T, K extends string> = T extends {
  readonly [P in K]: infer V extends string
}
  ? V
  : never

export type CollectionColumnIds<D> = D extends { readonly columns: infer C } ? StringMember<ElementOf<C>, 'id'> : never
export type CollectionSortIds<D> = D extends { readonly sorts?: infer S } ? IdsOfList<S> : never
export type CollectionPageSizes<D> = D extends {
  readonly pageSizes?: infer S
}
  ? ElementOf<S> & number
  : never
export type CollectionFilterIds<D> = KeysOf<D, 'filters'>
export type CollectionGroupIds<D> = KeysOf<D, 'groupings'>
export type CollectionActionIds<D> = KeysOf<D, 'actions'>
export type CollectionViewIds<D> = D extends {
  readonly views?: { readonly items?: infer I }
}
  ? IdsOfList<I>
  : never
export type CollectionLayoutIds<D> = D extends { readonly layouts: infer L } ? keyof L & CollectionLayout : never
export type CollectionRecordOf<D> = D extends {
  readonly record: { readonly type: CollectionType<infer R> }
}
  ? R
  : never
export type CollectionEditFields<D> = D extends { readonly edits?: infer E }
  ? IdsOfList<E> & keyof CollectionRecordOf<D> & string
  : never
export type CollectionSubRecordsCompletedField<D> = D extends {
  readonly record: { readonly subRecords: { readonly completed: infer F } }
}
  ? F & keyof CollectionRecordOf<D> & string
  : never
export type CollectionEventsOf<D> = D extends { readonly events?: infer E }
  ? unknown extends E
    ? Record<never, never>
    : {
        readonly [K in keyof E & string]: E[K] extends CollectionType<infer P> ? P : never
      }
  : Record<never, never>
export type WidenText<T> = T extends string
  ? string
  : T extends object
    ? { readonly [K in keyof T]: WidenText<T[K]> }
    : T

export type CollectionTextsOf<D> = CollectionTexts &
  (D extends { readonly texts?: infer T } ? (unknown extends T ? unknown : WidenText<NonNullable<T>>) : unknown)

type CatalogName<O> = O extends string ? O : never
export type CollectionCatalogNames<D> =
  | CatalogName<StringMember<ValuesOf<D, 'filters'>, 'options'>>
  | CatalogName<StringMember<ValuesOf<D, 'groupings'>, 'options'>>
  | CatalogName<StringMember<ValuesOf<D, 'actions'>, 'choices'>>

export interface CollectionCatalogOption {
  readonly id: string
  readonly label: string
  readonly icon?: string
  readonly imageUrl?: string
}

export type CollectionCatalogsOf<D> = {
  readonly [K in CollectionCatalogNames<D>]?: readonly CollectionCatalogOption[]
}

export interface CollectionActionState {
  readonly disabled: true
  readonly reason?: string
}

export type CollectionActionStateOf<D> = (input: {
  readonly action: CollectionActionIds<D>
  readonly scope: CollectionActionScope
  readonly records: readonly CollectionRecordOf<D>[]
}) => CollectionActionState | undefined

export type CollectionCatalogsLoadingOf<D> = {
  readonly [K in CollectionCatalogNames<D>]?: boolean
}

export type CollectionIconKeys<D> =
  | CollectionViewIds<D>
  | (D extends { readonly views?: { readonly all: true } } ? 'all' : never)
  | (D extends { readonly columns: infer C } ? StringMember<ElementOf<C>, 'icon'> : never)
  | StringMember<ValuesOf<D, 'filters'>, 'icon'>
  | StringMember<ValuesOf<D, 'actions'>, 'icon'>

type AddedOf<D, K extends 'actions' | 'columns'> = D extends {
  readonly __added?: infer A
}
  ? unknown extends A
    ? never
    : A extends { readonly [P in K]: infer I }
      ? I
      : never
  : never
export type CollectionAddedColumnIds<D> = AddedOf<D, 'columns'>
export type CollectionAddedActionIds<D> = AddedOf<D, 'actions'>
