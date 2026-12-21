import type { ComponentType, ReactNode } from 'react'
import type { CalendarRecordRenderContext } from '../../calendar/types'
import type { ListViewHeaderSelectProps } from '../../list-view/components/list-view-header'
import type { CollectionCalendarViewProps } from '../composition/collection-layout-outlet'
import type { CollectionBaseOf, CollectionLabelsOf } from './checks'
import type {
  CollectionActionIds,
  CollectionActionScope,
  CollectionActionState,
  CollectionAddedActionIds,
  CollectionCatalogsLoadingOf,
  CollectionCatalogsOf,
  CollectionColumnIds,
  CollectionDefinition,
  CollectionGroupIds,
  CollectionIconKeys,
  CollectionLayoutIds,
  CollectionPageSizes,
  CollectionRecordOf,
  CollectionTextsOf,
  CollectionViewIds,
  WidenText,
} from './definition'
import type { CollectionAction, CollectionChangeOf, CollectionRecordAction, CollectionStateOf } from './state'

type CollectionRender<P> = (props: P) => ReactNode | Promise<ReactNode>

export type { CollectionCatalogOption, CollectionCatalogsOf } from './definition'

export type CollectionIcon = ComponentType<{ className?: string }>

type DefinitionLabels<D> = (D extends { readonly labels: infer L } ? WidenText<L> : unknown) & CollectionLabelsOf<D>

export interface CollectionCellProps<D, TOptions = undefined> {
  record: CollectionRecordOf<D>
  labels: DefinitionLabels<D>
  texts: CollectionTextsOf<D>
  catalogs: CollectionCatalogsOf<D>
  icons: Readonly<Record<string, CollectionIcon | undefined>>
  options: TOptions
  locale: string
  timeZone?: string
  report: (action: CollectionRecordAction<D>) => void
}

export interface CollectionRecordProps<D, TOptions = undefined> extends CollectionCellProps<D, TOptions> {
  /** The id of the grouping on screen, `null` when the records are not grouped. */
  groupBy: string | null
  /** The menu of the actions the definition offers on the row and this record passes, the same one the table draws; `null` when there is none. */
  rowMenu: ReactNode
  /** List and kanban only: the fields of `layouts.list` or `layouts.kanban` (else every column after the title) that are visible and not the grouping, each the column's cell. In the list, each at its width, then the row menu when the definition offers row actions, placed alone in `ListRowTrailing` so they line up under the header columns; in the kanban, each a `KanbanCardField` with its label, placed in `KanbanCardBody`. */
  fields?: ReactNode
  /** Kanban only, with `record.subRecords` while `state.showSubRecords`: the sub-records count (`done/total` with `record.subRecords.completed`) as a `KanbanCardControl` whose menu reports `createSubRecord` or opens a dialog with their checklist; placed in `KanbanCardFooter`. */
  subRecords?: ReactNode
  selected: boolean
  /** `false` for a sub-record, which is not in `records` and cannot be selected: the renderer draws its checkbox disabled. */
  selectable: boolean
  /** Set only when the definition sets `selection`: reports one `select` change with the next selected ids. */
  onSelectedChange?: (selected: boolean) => void
  visibleColumns: readonly string[]
}

export interface CollectionCalendarRecordProps<D, TOptions = undefined> extends CollectionRecordProps<D, TOptions> {
  /** The day and placement of the piece drawn: a record that spans days renders once per day. */
  segment: CalendarRecordRenderContext
}

export interface CollectionSlotProps<D, TOptions = undefined> {
  /** The records are loading, the value of the `pending` prop of `Collection`: a slot that holds a control disables it while it is true. */
  pending: boolean
  state: CollectionStateOf<D>
  records: readonly CollectionRecordOf<D>[]
  labels: DefinitionLabels<D>
  texts: CollectionTextsOf<D>
  catalogs: CollectionCatalogsOf<D>
  icons: Readonly<Record<string, CollectionIcon | undefined>>
  options: TOptions
  locale: string
  timeZone?: string
  report: (action: CollectionAction<D>) => void
}

export interface CollectionKanbanGroupProps<D, TOptions = undefined> extends CollectionSlotProps<D, TOptions> {
  /** The column: its grouping, its option id (`null` for the column of records without a value), its title and the records it holds. */
  group: {
    readonly groupBy: CollectionGroupIds<D>
    readonly value: string | null
    readonly label: string
    readonly records: readonly CollectionRecordOf<D>[]
  }
}

export interface CollectionTableGroupProps<D, TOptions = undefined> extends CollectionSlotProps<D, TOptions> {
  /** The group row: its grouping, its option id, its title and the records on the page that hold that option. Records without a value join the group drawn before them and get no row of their own, so `value` is never `null`. */
  group: {
    readonly groupBy: CollectionGroupIds<D>
    readonly value: string
    readonly label: string
    readonly records: readonly CollectionRecordOf<D>[]
  }
  /** The column whose cell of the group row this renders. */
  column: CollectionColumnIds<D>
}

type TableLayout = 'datagrid' | 'datatable'

export type CollectionCell<D, TOptions = undefined> = CollectionRender<CollectionCellProps<D, TOptions>>
export type CollectionRecordRenderer<D, TOptions = undefined> = CollectionRender<CollectionRecordProps<D, TOptions>>
export type CollectionSlot =
  'beforeRecords' | 'footer' | 'toolbarCenter' | 'toolbarLeft' | 'toolbarEnd' | 'toolbarStart'

type RendererLayout = 'calendar' | 'gallery' | 'kanban' | 'list'

export interface CollectionListHeader {
  /** Lines the select-all checkbox and the title up with the row's own checkbox and leading media. */
  readonly selection?: Pick<ListViewHeaderSelectProps, 'inset' | 'mediaSize' | 'overlay'>
}

type BaseCell<D, K, TOptions> =
  CollectionBaseOf<D> extends infer B
    ? B extends unknown
      ? K extends CollectionColumnIds<B>
        ? CollectionCell<B, TOptions>
        : never
      : never
    : never

type BaseRecord<D, L, TOptions> =
  CollectionBaseOf<D> extends infer B
    ? B extends unknown
      ? L extends CollectionLayoutIds<B>
        ? L extends 'calendar'
          ? CollectionRender<CollectionCalendarRecordProps<B, TOptions>>
          : CollectionRecordRenderer<B, TOptions>
        : never
      : never
    : never

type BaseComponent<D, P extends 'kanbanGroup' | 'slot' | 'tableGroup', TOptions> =
  CollectionBaseOf<D> extends infer B
    ? B extends unknown
      ? CollectionRender<
          P extends 'kanbanGroup'
            ? CollectionKanbanGroupProps<B, TOptions>
            : P extends 'tableGroup'
              ? CollectionTableGroupProps<B, TOptions>
              : CollectionSlotProps<B, TOptions>
        >
      : never
    : never

type BaseRecords<D, TOptions> = [CollectionBaseOf<D>] extends [never]
  ? never
  : { readonly [L in RendererLayout]?: BaseRecord<D, L, TOptions> }

type BaseListHeader<D> = [CollectionBaseOf<D>] extends [never]
  ? never
  : CollectionListHeader | ((groupBy: never) => CollectionListHeader)

export type CollectionPartsInput<D, TOptions = undefined> = {
  readonly cells: {
    readonly [K in CollectionColumnIds<D>]: CollectionCell<D, TOptions> | BaseCell<D, K, TOptions>
  }
  readonly icons?: {
    readonly [K in CollectionIconKeys<D>]?: CollectionIcon
  } & { readonly [savedViewIcon: string]: CollectionIcon | undefined }
  readonly slots?: {
    readonly [S in CollectionSlot]?:
      CollectionRender<CollectionSlotProps<D, TOptions>> | BaseComponent<D, 'slot', TOptions>
  } & ('kanban' extends CollectionLayoutIds<D>
    ? {
        /** Rendered once per kanban column, in its header after the column's own controls. */
        readonly kanbanGroup?:
          CollectionRender<CollectionKanbanGroupProps<D, TOptions>> | BaseComponent<D, 'kanbanGroup', TOptions>
      }
    : { readonly kanbanGroup?: BaseComponent<D, 'kanbanGroup', TOptions> }) &
    ([CollectionLayoutIds<D> & TableLayout] extends [never]
      ? { readonly tableGroup?: BaseComponent<D, 'tableGroup', TOptions> }
      : [CollectionGroupIds<D>] extends [never]
        ? { readonly tableGroup?: BaseComponent<D, 'tableGroup', TOptions> }
        : {
            /** Rendered in the group row of the table and the data grid, once per column after the one holding the group's title. */
            readonly tableGroup?:
              CollectionRender<CollectionTableGroupProps<D, TOptions>> | BaseComponent<D, 'tableGroup', TOptions>
          })
} & ([CollectionLayoutIds<D> & RendererLayout] extends [never]
  ? { readonly records?: BaseRecords<D, TOptions> }
  : {
      readonly records: {
        readonly [L in CollectionLayoutIds<D> & RendererLayout]: L extends 'calendar'
          ? CollectionRender<CollectionCalendarRecordProps<D, TOptions>> | BaseRecord<D, L, TOptions>
          : CollectionRecordRenderer<D, TOptions> | BaseRecord<D, L, TOptions>
      }
    }) &
  ('list' extends CollectionLayoutIds<D>
    ? {
        /**
         * Where the list header places its select-all checkbox, or a function of the active grouping that returns it. The column titles come from `layouts.list.fields`.
         */
        readonly listHeader?: CollectionListHeader | ((groupBy: CollectionGroupIds<D> | null) => CollectionListHeader)
      }
    : { readonly listHeader?: BaseListHeader<D> }) &
  (undefined extends TOptions ? { readonly options?: TOptions } : { readonly options: TOptions })

declare const collectionPartsMark: unique symbol

export type CollectionParts<D, TOptions = undefined> = CollectionPartsInput<D, TOptions> & {
  readonly [collectionPartsMark]?: D
}

export interface CollectionRun {
  readonly ids: readonly string[]
  readonly choice?: string
}

type CalendarProp<D> =
  'calendar' extends CollectionLayoutIds<D>
    ? {
        /** The calendar's anchor, period and schedule, kept by the consumer like the records; the toolbar control that changes them is a slot. */
        calendar: Omit<
          CollectionCalendarViewProps<CollectionRecordOf<D>>,
          'loading' | 'loadingLabel' | 'locale' | 'onRecordReschedule' | 'renderRecord' | 'timeZone'
        >
      }
    : { calendar?: never }

type PageSizeProp<D> = [CollectionPageSizes<D>] extends [never]
  ? {
      /** With `total`, the footer shows the visible range. */
      pageSize?: number
    }
  : {
      /** The footer reads `state.pageSize`, the size chosen in its selector. */
      pageSize?: never
    }

type AddedActionHandlers<D> = [CollectionAddedActionIds<D>] extends [never]
  ? { actions?: never }
  : {
      actions: {
        readonly [K in CollectionAddedActionIds<D>]: (run: CollectionRun) => void
      }
    }

export type CollectionProps<D extends CollectionDefinition, TOptions = undefined> = {
  definition: D
  parts: CollectionParts<NoInfer<D>, TOptions>
  /** The page to show, already filtered, sorted and paginated by the consumer; rendered in the given order. */
  records: readonly CollectionRecordOf<D>[]
  /** The whole screen state; makes the component controlled. There is no control per field. */
  state?: CollectionStateOf<D>
  /** Laid over `initialCollectionState(definition)` when `state` is absent. */
  defaultState?: Partial<CollectionStateOf<D>>
  /** Called at most once per gesture, with the whole next state and the change that produced it. Never called on mount, from an effect, or for a gesture that changes nothing. */
  onStateChange?: (next: CollectionStateOf<D>, change: CollectionChangeOf<D>) => void
  /** Called at most once per gesture with what the person asks the consumer to do with data; after `onStateChange` when a gesture calls both. The error surface and its retry button render without it; rows render no open button without it. */
  onAction?: (action: CollectionAction<D>) => void
  /** Options of the filters, groupings and choices whose `options` name a catalog. */
  catalogs?: CollectionCatalogsOf<D>
  /** A catalog is still loading: the submenu of each filter whose `options` name it shows skeleton rows after the options already given. */
  catalogsLoading?: CollectionCatalogsLoadingOf<D>
  /** Called for each row action of a record and each selection action of the selected records; return `{ disabled: true, reason }` to keep the action in its menu disabled, with the reason under its label, instead of hiding it. Return `undefined` to leave it enabled. */
  actionState?(input: {
    readonly action: CollectionActionIds<D>
    readonly scope: CollectionActionScope
    readonly records: readonly CollectionRecordOf<D>[]
  }): CollectionActionState | undefined
  counts?: { readonly [K in CollectionViewIds<D> | 'all']?: number }
  /** The saved views of the `saved` group, shown only when the definition sets `views.saved`; `icon` is a key of `parts.icons`. */
  savedViews?: readonly {
    readonly id: string
    readonly label: string
    readonly icon?: string
  }[]
  /** The selected saved view differs from what is stored: the switcher offers the update item. */
  savedViewModified?: boolean
  /** A saved view change is in flight: duplicate and update stay disabled. */
  savedViewsPending?: boolean
  /** The saved views are still loading: the saved group of the switcher shows skeleton rows after the views already given. */
  savedViewsLoading?: boolean
  /** Rendered only when the definition sets `pagination`. */
  pageCount?: number
  total?: number
  /** Records are loading: skeleton rows without records, the reloading overlay over records already shown; the create control is disabled and every slot receives it. */
  pending?: boolean
  /** The load failed: the pattern's own error surface, with its default texts and a retry button reporting `onAction({ type: 'retry' })`, replaces the table and the footer, whatever `pending` and `records` hold; the toolbar stays. Clear it when a retry starts. */
  error?: boolean
  /** The records are narrowed by a filter or a view, so an empty page shows `texts.emptyFiltered`. */
  filtered?: boolean
  /** Defaults to `pt-BR`. */
  locale?: string
  /** Passed to every cell, record renderer and slot; without it an instant shows in the viewer's zone. */
  timeZone?: string
  /** Screen-level content per slot, rendered after the slot of the parts map. */
  slots?: { readonly [S in CollectionSlot]?: ReactNode }
  className?: string
} & AddedActionHandlers<D> &
  CalendarProp<D> &
  PageSizeProp<D>
