import type {
  CollectionActionIds,
  CollectionActionInput,
  CollectionAddedActionIds,
  CollectionAddedColumnIds,
  CollectionColumnIds,
  CollectionColumnInput,
  CollectionFilterIds,
  CollectionFilterInput,
  CollectionGroupIds,
  CollectionKanbanFieldInput,
  CollectionLabelMap,
  CollectionLabelsInput,
  CollectionLayoutIds,
  CollectionListFieldInput,
  CollectionPageSizes,
  CollectionRecordInput,
  CollectionRecordOf,
  CollectionSortIds,
  CollectionTextsOf,
  CollectionViewIds,
  ElementOf,
  IdsOfList,
  StringMember,
  ValuesOf,
} from './definition'
import type { CollectionDefaultsOf, CollectionIdsOf } from './state'

type Fail<M extends string> = { readonly [P in M]: never }
type Rule<C extends boolean, M extends string> = [C] extends [true] ? unknown : Fail<M>
type Within<A, B> = [A] extends [B] ? true : false
type Exactly<O, K> = [Exclude<keyof O, K>] extends [never]
  ? [Exclude<K, keyof O>] extends [never]
    ? true
    : false
  : false
type Member<D, K extends string> = D extends { readonly [P in K]?: infer M }
  ? unknown extends M
    ? Record<never, never>
    : NonNullable<M>
  : Record<never, never>
type LabelsPart<D, K extends string> = Member<Member<D, 'labels'>, K>
type DefaultsPart<D> = Member<D, 'defaults'>
type FieldsOf<T> = T extends unknown ? keyof T & string : never
type RecordFields<D> = keyof CollectionRecordOf<D> & string
type CollectionCreateIds<D> = IdsOfList<Member<Member<D, 'create'>, 'options'>>
type Present<T, K extends string> = T extends { readonly [P in K]: infer V } ? V : never

type ParentsOf<F> = F extends {
  readonly options: { readonly by: infer B extends string }
}
  ? B
  : never
type FilterParents<D> = ParentsOf<ValuesOf<D, 'filters'>>
type ColumnsOf<D> = D extends { readonly columns: infer C } ? ElementOf<C> : never
type ColumnSorts<D> = StringMember<ColumnsOf<D>, 'sort'>
type HiddenHeaderSorts<D> = StringMember<Extract<ColumnsOf<D>, { readonly headerHidden: true }>, 'sort'>
type KanbanGroup<D> = D extends {
  readonly layouts: {
    readonly kanban?: { readonly groupBy: infer G extends string }
  }
}
  ? G
  : never
type ListFieldIds<D> = D extends {
  readonly layouts: {
    readonly list?: { readonly fields: infer F }
  }
}
  ? StringMember<ElementOf<F>, 'id'>
  : never
type KanbanFieldIds<D> = D extends {
  readonly layouts: {
    readonly kanban?: { readonly fields?: infer F }
  }
}
  ? StringMember<ElementOf<F>, 'id'>
  : never
type SubRecordsField<D> = StringMember<Member<Member<D, 'record'>, 'subRecords'>, 'field'>
type RecordListFields<D> = {
  [K in RecordFields<D>]-?: NonNullable<CollectionRecordOf<D>[K]> extends readonly CollectionRecordOf<D>[] ? K : never
}[RecordFields<D>]
type SubRecordsCompleted<D> = StringMember<Member<Member<D, 'record'>, 'subRecords'>, 'completed'>
type SubRecordCreateFieldIds<D> = StringMember<
  ElementOf<Member<Member<Member<Member<D, 'record'>, 'subRecords'>, 'create'>, 'fields'>>,
  'id'
>
type RecordBooleanFields<D> = {
  [K in RecordFields<D>]-?: NonNullable<CollectionRecordOf<D>[K]> extends boolean ? K : never
}[RecordFields<D>]
type TableLayout = 'datagrid' | 'datatable'
type SubRecordLayout = TableLayout | 'kanban' | 'list'
type SubRecordsRule<D, C extends boolean> = [SubRecordsField<D>] extends [never] ? true : C
type PageSizesRule<D, C extends boolean> = D extends {
  readonly pageSizes: readonly number[]
}
  ? C
  : true
type Paginates<D> = D extends { readonly pagination: true } ? true : false
type Reorders<D> = D extends { readonly reorder: true } ? true : false
type ReorderRule<D, C extends boolean> = [Reorders<D>] extends [true] ? C : true
type WhenOf<T> = T extends { readonly when?: infer W } ? (unknown extends W ? never : FieldsOf<NonNullable<W>>) : never
type WhenFields<D> =
  | WhenOf<ValuesOf<D, 'actions'>>
  | (D extends { readonly record: { readonly openWhen?: infer W } }
      ? unknown extends W
        ? never
        : FieldsOf<NonNullable<W>>
      : never)
  | (D extends { readonly record: { readonly stickyWhen?: infer W } }
      ? unknown extends W
        ? never
        : FieldsOf<NonNullable<W>>
      : never)
type RecordKeys<D> = StringMember<Member<D, 'record'>, 'key'> | StringMember<Member<D, 'record'>, 'label'>

export type CollectionCheck<D> = Rule<
  Exactly<LabelsPart<D, 'columns'>, CollectionColumnIds<D>>,
  'labels.columns must name every column id and no other'
> &
  Rule<Exactly<LabelsPart<D, 'sorts'>, CollectionSortIds<D>>, 'labels.sorts must name every sort id and no other'> &
  Rule<
    Exactly<LabelsPart<D, 'filters'>, CollectionFilterIds<D>>,
    'labels.filters must name every filter id and no other'
  > &
  Rule<
    Exactly<LabelsPart<D, 'actions'>, CollectionActionIds<D>>,
    'labels.actions must name every action id and no other'
  > &
  Rule<
    Exactly<
      LabelsPart<D, 'views'>,
      CollectionViewIds<D> | (D extends { readonly views?: { readonly all: true } } ? 'all' : never)
    >,
    'labels.views must name every view id, plus all when views.all is true'
  > &
  Rule<Within<keyof LabelsPart<D, 'options'>, CollectionFilterIds<D>>, 'labels.options takes filter ids only'> &
  Rule<Within<keyof LabelsPart<D, 'anyValue'>, CollectionFilterIds<D>>, 'labels.anyValue takes filter ids only'> &
  Rule<Within<ColumnSorts<D>, CollectionSortIds<D>>, 'a column sort must be a declared sort id'> &
  Rule<Within<HiddenHeaderSorts<D>, never>, 'a column with a hidden header cannot sort'> &
  Rule<
    Within<FilterParents<D>, CollectionFilterIds<D> | 'view'>,
    'a filter options.by must be view or another filter id'
  > &
  Rule<Within<KanbanGroup<D>, CollectionGroupIds<D>>, 'layouts.kanban.groupBy must be a grouping id'> &
  Rule<Within<ListFieldIds<D>, CollectionColumnIds<D>>, 'layouts.list.fields takes column ids only'> &
  Rule<Within<KanbanFieldIds<D>, CollectionColumnIds<D>>, 'layouts.kanban.fields takes column ids only'> &
  Rule<ReorderRule<D, Within<'datatable', CollectionLayoutIds<D>>>, 'reorder needs the datatable layout'> &
  Rule<
    ReorderRule<D, Within<'datagrid' & CollectionLayoutIds<D>, never>>,
    'reorder draws on the datatable only; remove the datagrid layout'
  > &
  Rule<ReorderRule<D, Within<SubRecordsField<D>, never>>, 'reorder cannot combine with sub-records'> &
  Rule<
    Within<SubRecordsField<D>, RecordListFields<D>>,
    'record.subRecords.field must name a record field that holds a list of records'
  > &
  Rule<
    Within<SubRecordsCompleted<D>, RecordBooleanFields<D>>,
    'record.subRecords.completed must name a boolean record field'
  > &
  Rule<
    Within<SubRecordCreateFieldIds<D>, CollectionColumnIds<D>>,
    'record.subRecords.create.fields takes column ids only'
  > &
  Rule<
    SubRecordsRule<D, [SubRecordLayout & CollectionLayoutIds<D>] extends [never] ? false : true>,
    'sub-records need the datatable, datagrid, list or kanban layout'
  > &
  Rule<PageSizesRule<D, Paginates<D>>, 'pageSizes needs pagination'> &
  Rule<Member<D, 'pageSizes'> extends readonly [] ? false : true, 'pageSizes needs at least one size'> &
  Rule<Within<RecordKeys<D>, RecordFields<D>>, 'record.key and record.label must be record fields'> &
  Rule<Within<WhenFields<D>, RecordFields<D>>, 'a when field must be a record field'> &
  Rule<Within<IdsOfList<Member<D, 'edits'>>, RecordFields<D>>, 'edits must be record fields'> &
  Rule<
    Within<StringMember<Member<DefaultsPart<D>, 'sort'>, 'id'>, CollectionSortIds<D>>,
    'defaults.sort.id must be a sort id'
  > &
  Rule<
    Within<Exclude<Present<DefaultsPart<D>, 'groupBy'>, null>, CollectionGroupIds<D>>,
    'defaults.groupBy must be a grouping id'
  > &
  Rule<
    Within<Exclude<Present<DefaultsPart<D>, 'view'>, null>, CollectionViewIds<D>>,
    'defaults.view must be a view id'
  > &
  Rule<
    Within<keyof Member<DefaultsPart<D>, 'filters'>, CollectionFilterIds<D>>,
    'defaults.filters takes filter ids only'
  > &
  Rule<
    Within<IdsOfList<Member<DefaultsPart<D>, 'visibleColumns'>>, CollectionColumnIds<D>>,
    'defaults.visibleColumns takes column ids only'
  > &
  Rule<
    Within<Present<DefaultsPart<D>, 'layout'>, CollectionLayoutIds<D>>,
    'defaults.layout must be a declared layout'
  > &
  Rule<
    Within<Present<DefaultsPart<D>, 'pageSize'>, CollectionPageSizes<D>>,
    'defaults.pageSize must be one of pageSizes'
  >

export type CollectionDeepPartial<V> = V extends readonly unknown[]
  ? V
  : V extends object
    ? { readonly [K in keyof V]?: CollectionDeepPartial<V[K]> }
    : V

export interface CollectionLabelsOf<D> {
  readonly columns: { readonly [K in CollectionColumnIds<D>]: string }
  readonly sorts: { readonly [K in CollectionSortIds<D>]: string }
  readonly filters: { readonly [K in CollectionFilterIds<D>]: string }
  readonly actions: { readonly [K in CollectionActionIds<D>]: string }
  readonly views: { readonly [K in CollectionViewIds<D> | 'all']?: string }
  readonly options: {
    readonly [K in CollectionFilterIds<D>]?: CollectionLabelMap
  }
  readonly anyValue: { readonly [K in CollectionFilterIds<D>]?: string }
}

export interface CollectionChangeInput<D> {
  readonly columns?: {
    readonly [K in CollectionColumnIds<D>]?: Partial<Omit<CollectionColumnInput, 'id' | 'sort'>> & {
      readonly sort?: CollectionSortIds<D>
    }
  }
  readonly filters?: {
    readonly [K in CollectionFilterIds<D>]?: Partial<CollectionFilterInput>
  }
  readonly actions?: {
    readonly [K in CollectionActionIds<D>]?: Partial<CollectionActionInput>
  }
  readonly labels?: CollectionDeepPartial<CollectionLabelsOf<D>>
  readonly texts?: CollectionDeepPartial<CollectionTextsOf<D>>
  readonly defaults?: CollectionDefaultsOf<Omit<CollectionIdsOf<D>, 'column'> & { column: string }>
  readonly create?: {
    readonly options?: readonly CollectionCreateIds<D>[]
  }
  readonly layouts?: readonly CollectionLayoutIds<D>[]
  readonly list?: {
    readonly fields: readonly CollectionListFieldInput[]
  }
  readonly kanban?: {
    readonly fields: readonly CollectionKanbanFieldInput[]
  }
  readonly sortDirection?: boolean
  readonly groupLayouts?: readonly CollectionLayoutIds<D>[]
}

export interface CollectionRemoveInput<D> {
  readonly columns?: readonly CollectionColumnIds<D>[]
  readonly sorts?: readonly CollectionSortIds<D>[]
  readonly filters?: readonly CollectionFilterIds<D>[]
  readonly groupings?: readonly CollectionGroupIds<D>[]
  readonly actions?: readonly CollectionActionIds<D>[]
  readonly views?: readonly CollectionViewIds<D>[]
  readonly layouts?: readonly CollectionLayoutIds<D>[]
  readonly savedViews?: true
  readonly savePreference?: true
  readonly create?: true
  readonly selection?: true
}

export interface CollectionAddInput {
  readonly columns?: readonly (CollectionColumnInput & {
    readonly after?: string
  })[]
  readonly sorts?: readonly string[]
  readonly filters?: { readonly [id: string]: CollectionFilterInput }
  readonly actions?: { readonly [id: string]: CollectionActionInput }
  readonly views?: readonly string[]
  readonly labels?: Partial<CollectionLabelsInput>
  readonly subRecords?: NonNullable<CollectionRecordInput['subRecords']>
}

type MaybeRemoved<R, K extends string> = IdsOfList<Member<R, K>>
type ListIncludes<L, I> = L extends readonly unknown[]
  ? number extends L['length']
    ? false
    : I extends L[number]
      ? true
      : false
  : false
type SurelyRemoved<R, K extends string, TIds> = {
  [I in TIds & string]: [ListIncludes<Member<R, K>, I>] extends [true] ? I : never
}[TIds & string]
type AddedColumns<A> = Member<A, 'columns'> extends infer C ? StringMember<ElementOf<C>, 'id'> : never
type AddedList<A, K extends string> = IdsOfList<Member<A, K>>
type AddedKeys<A, K extends string> = keyof Member<A, K> & string
type AddedSubRecordsField<A> = StringMember<Member<A, 'subRecords'>, 'field'>
type AddedSubRecordsCompleted<A> = StringMember<Member<A, 'subRecords'>, 'completed'>
type AddedSubRecordCreateFieldIds<A> = StringMember<
  ElementOf<Member<Member<Member<A, 'subRecords'>, 'create'>, 'fields'>>,
  'id'
>

type RemainingFilters<D, R> = Omit<Member<D, 'filters'>, MaybeRemoved<R, 'filters'>>
type RemainingColumnSorts<D, R> = StringMember<
  Exclude<ColumnsOf<D>, { readonly id: MaybeRemoved<R, 'columns'> }>,
  'sort'
>

export type CollectionExtendCheck<D, R, A> = Rule<
  Within<CollectionColumnIds<D> & AddedColumns<A>, never>,
  'add.columns: this id already exists; change it instead'
> &
  Rule<Within<CollectionSortIds<D> & AddedList<A, 'sorts'>, never>, 'add.sorts: this id already exists'> &
  Rule<Within<CollectionFilterIds<D> & AddedKeys<A, 'filters'>, never>, 'add.filters: this id already exists'> &
  Rule<Within<CollectionActionIds<D> & AddedKeys<A, 'actions'>, never>, 'add.actions: this id already exists'> &
  Rule<Within<CollectionViewIds<D> & AddedList<A, 'views'>, never>, 'add.views: this id already exists'> &
  Rule<
    [AddedSubRecordsField<A>] extends [never] ? true : [SubRecordsField<D>] extends [never] ? true : false,
    'add.subRecords: the definition already has sub-records'
  > &
  Rule<
    Within<AddedSubRecordsField<A>, RecordListFields<D>>,
    'add.subRecords.field must name a record field that holds a list of records'
  > &
  Rule<
    Within<AddedSubRecordsCompleted<A>, RecordBooleanFields<D>>,
    'add.subRecords.completed must name a boolean record field'
  > &
  Rule<
    Within<
      AddedSubRecordCreateFieldIds<A>,
      Exclude<CollectionColumnIds<D>, MaybeRemoved<R, 'columns'>> | AddedColumns<A>
    >,
    'add.subRecords.create.fields takes column ids that stay'
  > &
  Rule<
    Within<
      StringMember<ElementOf<Member<A, 'columns'>>, 'after'>,
      Exclude<CollectionColumnIds<D>, MaybeRemoved<R, 'columns'>> | AddedColumns<A>
    >,
    'add.columns after must name a column that stays'
  > &
  Rule<
    Exactly<Member<Member<A, 'labels'>, 'columns'>, AddedColumns<A>>,
    'add.labels.columns must name every added column'
  > &
  Rule<
    Exactly<Member<Member<A, 'labels'>, 'sorts'>, AddedList<A, 'sorts'>>,
    'add.labels.sorts must name every added sort'
  > &
  Rule<
    Exactly<Member<Member<A, 'labels'>, 'filters'>, AddedKeys<A, 'filters'>>,
    'add.labels.filters must name every added filter'
  > &
  Rule<
    Exactly<Member<Member<A, 'labels'>, 'actions'>, AddedKeys<A, 'actions'>>,
    'add.labels.actions must name every added action'
  > &
  Rule<
    Within<MaybeRemoved<R, 'filters'> & ParentsOf<RemainingFilters<D, R>[keyof RemainingFilters<D, R>]>, never>,
    'remove.filters: another filter takes its options from this one'
  > &
  Rule<
    Within<MaybeRemoved<R, 'sorts'> & RemainingColumnSorts<D, R>, never>,
    'remove.sorts: a column header sorts by this one'
  > &
  Rule<
    Within<
      StringMember<ElementOf<Member<A, 'columns'>>, 'sort'>,
      Exclude<CollectionSortIds<D>, MaybeRemoved<R, 'sorts'>> | AddedList<A, 'sorts'>
    >,
    'add.columns sort must name a sort that stays or one added'
  > &
  Rule<
    Within<MaybeRemoved<R, 'sorts'> & StringMember<Member<DefaultsPart<D>, 'sort'>, 'id'>, never>,
    'remove.sorts: the definition defaults to this sort'
  > &
  Rule<
    Within<MaybeRemoved<R, 'groupings'> & KanbanGroup<D>, never>,
    'remove.groupings: the kanban groups by this one'
  > &
  Rule<
    ReorderRule<D, Within<MaybeRemoved<R, 'layouts'> & 'datatable', never>>,
    'remove.layouts: reorder draws on the datatable'
  > &
  Rule<
    SubRecordsRule<
      D,
      [Exclude<SubRecordLayout & CollectionLayoutIds<D>, MaybeRemoved<R, 'layouts'>>] extends [never] ? false : true
    >,
    'remove.layouts: sub-records need the datatable, datagrid, list or kanban layout'
  >

type ChangedFieldIds<C, L extends string> = StringMember<ElementOf<Member<Member<C, L>, 'fields'>>, 'id'>

export type CollectionChangeCheck<D, C, R = unknown, A = unknown> = Rule<
  Within<keyof Member<C, 'columns'>, CollectionColumnIds<D>>,
  'change.columns takes existing column ids only'
> &
  Rule<
    Within<ChangedFieldIds<C, 'list'>, Exclude<CollectionColumnIds<D>, MaybeRemoved<R, 'columns'>> | AddedColumns<A>>,
    'change.list.fields takes the column ids that stay or are added'
  > &
  Rule<
    Within<ChangedFieldIds<C, 'kanban'>, Exclude<CollectionColumnIds<D>, MaybeRemoved<R, 'columns'>> | AddedColumns<A>>,
    'change.kanban.fields takes the column ids that stay or are added'
  > &
  Rule<
    Within<
      IdsOfList<Member<Member<C, 'defaults'>, 'visibleColumns'>>,
      Exclude<CollectionColumnIds<D>, MaybeRemoved<R, 'columns'>> | AddedColumns<A>
    >,
    'change.defaults.visibleColumns takes the column ids that stay or are added'
  > &
  Rule<Within<keyof Member<C, 'filters'>, CollectionFilterIds<D>>, 'change.filters takes existing filter ids only'> &
  Rule<Within<keyof Member<C, 'actions'>, CollectionActionIds<D>>, 'change.actions takes existing action ids only'> &
  Rule<
    Within<keyof Member<Member<C, 'labels'>, 'columns'>, CollectionColumnIds<D>>,
    'change.labels.columns takes existing column ids only'
  > &
  Rule<
    Within<keyof Member<Member<C, 'labels'>, 'sorts'>, CollectionSortIds<D>>,
    'change.labels.sorts takes existing sort ids only'
  > &
  Rule<
    Within<keyof Member<Member<C, 'labels'>, 'filters'>, CollectionFilterIds<D>>,
    'change.labels.filters takes existing filter ids only'
  > &
  Rule<
    Within<keyof Member<Member<C, 'labels'>, 'actions'>, CollectionActionIds<D>>,
    'change.labels.actions takes existing action ids only'
  > &
  Rule<
    Within<keyof Member<Member<C, 'labels'>, 'views'>, CollectionViewIds<D> | 'all'>,
    'change.labels.views takes existing view ids only'
  > &
  Rule<
    Within<keyof Member<Member<C, 'labels'>, 'options'>, CollectionFilterIds<D>>,
    'change.labels.options takes existing filter ids only'
  > &
  Rule<
    Within<keyof Member<Member<C, 'labels'>, 'anyValue'>, CollectionFilterIds<D>>,
    'change.labels.anyValue takes existing filter ids only'
  > &
  Rule<Within<keyof Member<C, 'texts'>, keyof CollectionTextsOf<D>>, 'change.texts takes existing text keys only'>

declare const collectionBaseMark: unique symbol

export type CollectionBaseOf<D> = typeof collectionBaseMark extends keyof D
  ? NonNullable<D[typeof collectionBaseMark]>
  : never

type Without<T, K extends PropertyKey> = {
  readonly [P in Exclude<keyof T, K>]: T[P]
}
type Flagged<R, K extends string> = R extends { readonly [P in K]: true } ? K : never
type DefinitionFlags<R> = Flagged<R, 'create'> | Flagged<R, 'savePreference'> | Flagged<R, 'selection'>

export type CollectionExtended<D, R, A> = Without<
  D,
  | 'actions'
  | 'columns'
  | 'filters'
  | 'groupings'
  | 'layouts'
  | 'sorts'
  | 'views'
  | '__added'
  | typeof collectionBaseMark
  | DefinitionFlags<R>
> & {
  readonly [collectionBaseMark]?: D | CollectionBaseOf<D>
  readonly columns: readonly (
    | Exclude<ElementOf<Member<D, 'columns'>>, { readonly id: SurelyRemoved<R, 'columns', CollectionColumnIds<D>> }>
    | ElementOf<Member<A, 'columns'>>
  )[]
  readonly sorts: readonly (
    Exclude<CollectionSortIds<D>, SurelyRemoved<R, 'sorts', CollectionSortIds<D>>> | AddedList<A, 'sorts'>
  )[]
  readonly filters: Without<Member<D, 'filters'>, SurelyRemoved<R, 'filters', CollectionFilterIds<D>>> &
    Member<A, 'filters'>
  readonly groupings: Without<Member<D, 'groupings'>, SurelyRemoved<R, 'groupings', CollectionGroupIds<D>>>
  readonly actions: Without<Member<D, 'actions'>, SurelyRemoved<R, 'actions', CollectionActionIds<D>>> &
    Member<A, 'actions'>
  readonly layouts: Without<Member<D, 'layouts'>, SurelyRemoved<R, 'layouts', CollectionLayoutIds<D>>>
  readonly views: Without<
    Member<D, 'views'>,
    'items' | ([Flagged<R, 'savedViews'>] extends [never] ? never : 'saved')
  > & {
    readonly items: readonly (
      Exclude<CollectionViewIds<D>, SurelyRemoved<R, 'views', CollectionViewIds<D>>> | AddedList<A, 'views'>
    )[]
  }
  readonly __added?: {
    readonly columns: CollectionAddedColumnIds<D> | AddedColumns<A>
    readonly actions: CollectionAddedActionIds<D> | AddedKeys<A, 'actions'>
  }
} & (A extends { readonly subRecords: infer S }
    ? { readonly record: Member<D, 'record'> & { readonly subRecords: S } }
    : unknown)
