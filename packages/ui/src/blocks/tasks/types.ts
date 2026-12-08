import type { CollectionPaginationButtonLabels } from '@tc96/ui/patterns/collection-pagination/components/collection-pagination'
import type { PeoplePropertyLabels, TagsPropertyLabels } from '@tc96/ui/patterns/properties/core'
import type { PropertyTone } from '@tc96/ui/property-meta'
import type { ReactNode } from 'react'
import type {
  DataCollectionFormatProps,
  DataCollectionLoadLabels,
  DataCollectionLoadProps,
  DataCollectionPerson,
  DataCollectionSavedView,
  DataCollectionSavedViewLabels,
} from '../shared/collection/types'
import type { DataPriority } from '../shared/properties/data-priority'

import type { TasksColumnId, TasksFilterId, TasksGroupBy, TasksKanbanGroupBy, TasksMode } from './tasks-ids'
import type { TasksViewSettingsSchema } from './tasks-schema-ui'

export type { TasksColumnId, TasksFilterId, TasksGroupBy, TasksKanbanGroupBy, TasksMode }
export type TasksListMode = Exclude<TasksMode, 'datatable'>

export type TasksTableMode = Exclude<TasksMode, 'list'>

export type TasksStatus = 'canceled' | 'done' | 'in-progress' | 'todo'

export type TasksPriority = DataPriority

export type TasksPriorityFilter = TasksPriority | 'none'

export type TasksSort = 'due' | 'priority' | 'kind' | 'title' | 'updated'

export type TasksSortDirection = 'asc' | 'desc'

export type TasksSortColumn = Extract<TasksSort, TasksColumnId>

export type TasksPerson = DataCollectionPerson

export type TasksSavedView = DataCollectionSavedView

export interface TasksOption {
  id: string
  label: string
}

export interface TasksTag extends TasksOption {
  tone: PropertyTone
}

export interface TasksTask {
  assigneeIds: string[]
  creatorId: string | null
  dueAt: string | null
  id: string
  overdue?: boolean
  priority: TasksPriority | null
  kindId: string | null
  status: TasksStatus
  tagIds: string[]
  title: string
  updatedAt: string
}

export interface TasksVocabularyLabels {
  columns: Record<TasksColumnId, string>
  filterAll: Record<TasksFilterId, string>
  filterBy: Record<TasksFilterId, string>
  groupings: Record<TasksGroupBy | 'none', string>
  modes: Record<TasksMode, string>
  paginationButtons: CollectionPaginationButtonLabels
  peoplePicker: PeoplePropertyLabels
  priorities: Record<TasksPriority, string>
  savedViews: DataCollectionSavedViewLabels
  sorts: Record<TasksSort, string>
  statuses: Record<TasksStatus, string>
  tagPicker: TagsPropertyLabels
}

export interface TasksLabels extends DataCollectionLoadLabels, TasksVocabularyLabels {
  activeFilters: (count: number) => string
  changeStatus: (status: string) => string
  clearDate: string
  clearFilters: string
  clearSelection: string
  complete: string
  create: string
  delete: string
  empty: string
  emptyColumn: string
  filter: string
  group: string
  groupBy: string
  groupToggle: (group: string, collapsed: boolean) => string
  layout: string
  layoutBy: string
  moreOptions: string
  noCreator: string
  noDue: string
  noPriority: string
  noKind: string
  noResult: string
  openTask: (title: string) => string
  pageRange: (first: number, last: number, total: number) => string
  pagination: string
  reset: string
  savePreference: string
  selectedCount: (count: number) => string
  selectionActions: string
  selectAll: string
  selectTask: (title: string) => string
  showAllColumns: string
  sort: string
  sortBy: string
  sortColumn: (column: TasksSortColumn, direction: TasksSortDirection | null) => string
  status: string
  title: string
  toolbar: string
  unassigned: string
  viewList: string
  visibleColumns: string
}

export type TasksLabelsOverride<TLabels extends TasksLabels = TasksLabels> = Partial<
  Omit<TLabels, keyof TasksVocabularyLabels>
> & {
  [TGroup in keyof TasksVocabularyLabels]?: Partial<TLabels[TGroup]>
}

export interface TasksDataProps {
  /**
   * The people: the options of Responsáveis in a row, in the filter and in the
   * action bar.
   */
  people?: TasksPerson[]
  /**
   * The task kinds: the options of Projeto in a row, in the filter and in the
   * action bar.
   */
  kinds?: TasksOption[]
  /** The tag catalog: the tags of a row and the Tags filter. */
  tags?: TasksTag[]
  /** The tasks to list. Keep the array stable between renders. */
  tasks: TasksTask[]
}

export interface TasksViewBuilderProps<TMode extends TasksMode = TasksMode> {
  /**
   * The filters the Filtrar submenu offers; a filter shows only when it is
   * listed and its callback is passed.
   */
  filters?: readonly TasksFilterId[]
  /** The groupings the Agrupamento submenu offers. */
  groupBys?: readonly TasksGroupBy[]
  /**
   * The layouts the layout tabs offer, in the order Lista, Kanban, Tabela; with
   * fewer than two the tabs do not render.
   */
  modes?: readonly TMode[]
  /**
   * Called with the new list when the Colunas submenu changes the visible
   * columns.
   */
  onVisibleColumnsChange?: (columns: TasksColumnId[]) => void
  /** The sorts the Ordenação submenu offers; it needs `onSortChange`. */
  sorts?: readonly TasksSort[]
  /**
   * The visible columns of the Tabela and the list; defaults to every column.
   * The title always stays.
   */
  visibleColumns?: readonly TasksColumnId[]
  /**
   * The Exibição menu as data; defaults to a schema built from `labels`,
   * `modes`, `groupBys`, `filters` and the columns each layout toggles. A
   * custom schema must keep the item ids `groupBy` and `sort` (Agrupamento,
   * Ordenação), `status`, `priority`, `assignee` and `kind` (the filters) and
   * the fields group `columns`, with the modes of `modes`; the block maps them
   * to `groupBy`, `sort`, the filter props and `visibleColumns`, and supplies
   * the options of `sort`, `status`, `priority`, `assignee` and `kind`. With a
   * custom schema, `labels`, `groupBys` and `filters` no longer shape the menu
   * texts and items. Spread `tasksViewSettingsSchema` to change only some of it.
   */
  viewSettingsSchema?: TasksViewSettingsSchema
}

export interface TasksViewStateProps<TMode extends TasksMode = TasksMode> {
  /** Ids of the collapsed groups. */
  collapsedGroupIds?: string[]
  /**
   * The active grouping, `null` for none. Controlled only with
   * `onGroupByChange`.
   */
  groupBy?: TasksGroupBy | null
  /** The active layout. Controlled only with `onModeChange`. */
  mode?: TMode
  /** Called with the new list when a group is collapsed or expanded. */
  onCollapsedGroupIdsChange?: (groupIds: string[]) => void
  /** Called when the Agrupamento submenu changes the grouping. */
  onGroupByChange?: (groupBy: TasksGroupBy | null) => void
  /** Called when the layout tabs change the layout. */
  onModeChange?: (mode: TMode) => void
  /** Called with the chosen sort and its direction. */
  onSortChange?: (sort: TasksSort, direction: TasksSortDirection) => void
  /** The active sort. Controlled only with `onSortChange`. */
  sort?: TasksSort
  /** The direction of the active sort. */
  sortDirection?: TasksSortDirection
}

export interface TasksFilterProps {
  /** Id of the person the Responsável filter keeps; `null` when off. */
  assigneeFilter?: string | null
  /**
   * Whether a filter is active; picks the no-result message instead of the
   * empty one.
   */
  filtered?: boolean
  /**
   * Renders the Responsável filter; called with the chosen person id, or `null`
   * to clear it.
   */
  onAssigneeFilterChange?: (assigneeId: string | null) => void
  /**
   * Renders the Prioridade filter; called with the chosen priority, or `null`
   * to clear it.
   */
  onPriorityFilterChange?: (priority: TasksPriorityFilter | null) => void
  /**
   * Renders the Projeto filter; called with the chosen kind id, or `null` to
   * clear it.
   */
  onKindFilterChange?: (kindId: string | null) => void
  /**
   * Renders the Status filter; called with the chosen status, or `null` to
   * clear it.
   */
  onStatusFilterChange?: (status: TasksStatus | null) => void
  /**
   * The active Prioridade filter, `none` for tasks without one; `null` when
   * off.
   */
  priorityFilter?: TasksPriorityFilter | null
  /** Id of the kind the Projeto filter keeps; `null` when off. */
  kindFilter?: string | null
  /** The active Status filter, `null` when off. */
  statusFilter?: TasksStatus | null
}

export interface TasksActionProps {
  /**
   * Makes Responsáveis editable in a row and on a card; called with the task id
   * and the whole new list of person ids.
   */
  onAssigneesChange?: (taskId: string, assigneeIds: string[]) => void
  /** Renders the primary create button; called when it is pressed. */
  onCreate?: () => void
  /**
   * Makes Vencimento editable in a row and on a card; called with the task id
   * and the day as `YYYY-MM-DD`, or `null` when cleared.
   */
  onDueChange?: (taskId: string, dueAt: string | null) => void
  /** Makes a row or a card open the task; called with its id. */
  onOpen?: (taskId: string) => void
  /**
   * Makes Prioridade editable in a row and on a card; called with the task id
   * and the priority, or `null` for none. A Kanban drop between priority
   * columns calls it too.
   */
  onPriorityChange?: (taskId: string, priority: TasksPriority | null) => void
  /**
   * Makes Projeto editable in a row and on a card; called with the task id and
   * the kind id, or `null` for none.
   */
  onKindChange?: (taskId: string, kindId: string | null) => void
  /** Called with the chosen status, or `null` to show every status. */
  onStatusChange?: (taskId: string, status: TasksStatus) => void
  /**
   * Makes Tags editable in a row and on a card; called with the task id and the
   * whole new list of tag ids.
   */
  onTagsChange?: (taskId: string, tagIds: string[]) => void
}

export interface TasksSelectionProps {
  /**
   * Adds the Responsáveis action to the selection action bar; called with the
   * selected task ids and the new list of person ids, one person or an empty
   * list for none.
   */
  onBulkAssigneesChange?: (taskIds: string[], assigneeIds: string[]) => void
  /**
   * Adds the delete action to the selection action bar; called with the
   * selected task ids.
   */
  onBulkDelete?: (taskIds: string[]) => void
  /**
   * Adds the Prioridade action to the selection action bar; called with the
   * selected task ids and the priority, or `null` for none.
   */
  onBulkPriorityChange?: (taskIds: string[], priority: TasksPriority | null) => void
  /**
   * Adds the Projeto action to the selection action bar; called with the
   * selected task ids and the kind id, or `null` for none.
   */
  onBulkKindChange?: (taskIds: string[], kindId: string | null) => void
  /**
   * Adds the Status action to the selection action bar; called with the
   * selected task ids and the status.
   */
  onBulkStatusChange?: (taskIds: string[], status: TasksStatus) => void
  /** Called with the new selection. */
  onSelectedIdsChange?: (taskIds: string[]) => void
  /** Ids of the selected tasks. */
  selectedIds?: string[]
}

export interface TasksPaginationProps {
  /** Called with the new page number. */
  onPageChange?: (page: number) => void
  /** The current page, starting at 1. */
  page?: number
  /** Number of pages; the pagination footer renders while there are tasks. */
  pageCount?: number
  /** Rows per page. */
  pageSize?: number
  /** Number of tasks across every page, for the range summary. */
  total?: number
}

export interface TasksSavedViewProps {
  /**
   * Renders the create action of the view switcher; called when it is chosen.
   */
  onSavedViewCreate?: () => void
  /**
   * Renders the delete action of the view switcher; called with the id of the
   * saved view.
   */
  onSavedViewDelete?: (savedViewId: string) => void
  /**
   * Renders the duplicate action of the view switcher; called with the id of
   * the saved view.
   */
  onSavedViewDuplicate?: (savedViewId: string) => void
  /**
   * Renders the rename action of the view switcher; called with the id of the
   * saved view.
   */
  onSavedViewRename?: (savedViewId: string) => void
  /**
   * Called with the id of the saved view the user chose, or `null` for the
   * default view.
   */
  onSavedViewSelect?: (savedViewId: string | null) => void
  /**
   * Renders the update action of the view switcher, offered while
   * `savedViewModified` is set; called when it is chosen.
   */
  onSavedViewUpdate?: () => void
  /** Renders Salvar preferência at the end of Exibição; called when chosen. */
  onSavePreference?: () => void
  /** Id of the active saved view; `null` for the default view. */
  savedViewId?: string | null
  /** Marks the active saved view as changed and offers to update it. */
  savedViewModified?: boolean
  /** The saved views the view switcher lists. */
  savedViews?: TasksSavedView[]
  /** Shows the view switcher in its loading state. */
  savedViewsLoading?: boolean
  /** Disables the saved view actions while one is being saved. */
  savedViewsPending?: boolean
}

export interface TasksBaseProps<TLabels extends TasksLabels = TasksLabels, TMode extends TasksMode = TasksMode>
  extends
    DataCollectionLoadProps,
    DataCollectionFormatProps,
    TasksDataProps,
    TasksViewBuilderProps<TMode>,
    TasksViewStateProps<TMode>,
    TasksFilterProps,
    TasksActionProps,
    TasksSelectionProps {
  /** Merged into the root classes. */
  className?: string
  /**
   * Overrides the texts; the vocabulary groups (`columns`, `modes`,
   * `priorities`, `sorts`, `statuses` and the like) merge key by key.
   */
  labels?: TasksLabelsOverride<TLabels>
  /**
   * ISO instant treated as the current time when dates are shown; defaults to
   * the moment the block mounted.
   */
  now?: string
}

export interface TasksCreateOption extends TasksOption {
  icon?: ReactNode
}

export interface TasksProps extends Omit<TasksBaseProps, 'onCreate'>, TasksPaginationProps, TasksSavedViewProps {
  /**
   * The kinds of task the Nova tarefa button offers as a menu; without them the
   * button creates at once.
   */
  createOptions?: TasksCreateOption[]
  /**
   * Renders the Nova tarefa button; called with the chosen kind id, or with no
   * argument when the button has no menu.
   */
  onCreate?: (optionId?: string) => void
}
