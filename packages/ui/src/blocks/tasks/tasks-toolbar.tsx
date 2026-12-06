import { CaretDownIcon } from '@phosphor-icons/react'
import { Button } from '@tc96/ui/button'
import { Menu, MenuItem, MenuPopup, MenuTrigger } from '@tc96/ui/menu'
import { Action } from '@tc96/ui/patterns/collection/shared/components/collection-action'
import { CollectionToolbar } from '@tc96/ui/patterns/toolbar/components/collection-toolbar'
import {
  resolveViewSettingsLayout,
  ViewSettingsMenu,
  type ViewSettingsSchemaOption,
  type ViewSettingsValue,
} from '@tc96/ui/patterns/view-settings/components'
import { ToolbarButton } from '@tc96/ui/toolbar'
import { type ReactNode, useMemo } from 'react'
import { dataCollectionModeIcons } from '../shared/collection/data-collection-toolbar'
import { tasksColumnIds, tasksKanbanGroupBys, tasksNoGroup, tasksPriorityFilters, tasksStatuses } from './options'
import { tasksTableToggleableColumns } from './tasks-columns'
import { tasksListToggleableColumns } from './tasks-records'
import { createTasksViewSettings, type TasksViewSettingsSchema } from './tasks-schema-ui'
import type {
  TasksColumnId,
  TasksCreateOption,
  TasksFilterId,
  TasksGroupBy,
  TasksKanbanGroupBy,
  TasksLabels,
  TasksMode,
  TasksOption,
  TasksPerson,
  TasksPriorityFilter,
  TasksSort,
  TasksStatus,
} from './types'

export interface TasksToolbarProps {
  /** Id of the person the Responsável filter keeps; `null` when off. */
  assigneeFilter: string | null
  /**
   * The filters the Filtrar submenu offers; a filter shows only when it is
   * listed and its callback is passed.
   */
  filters: readonly TasksFilterId[]
  /** The active grouping, `null` for none. */
  groupBy: TasksGroupBy | null
  /** The groupings the Agrupamento submenu offers. */
  groupBys: readonly TasksGroupBy[]
  /** The grouping the Kanban uses: Prioridade or Status. */
  kanbanGroupBy: TasksKanbanGroupBy
  /** Id of the kind the Projeto filter keeps; `null` when off. */
  kindFilter: string | null
  /**
   * The task kinds: the options of Projeto in a row, in the filter and in the
   * action bar.
   */
  kinds: readonly TasksOption[]
  /** Resolved texts of the block, with every key present. */
  labels: TasksLabels
  /**
   * Whether the data is loading; the toolbar keeps its heading and hides the
   * controls.
   */
  loading: boolean
  /** The layout in use. */
  mode: TasksMode
  /**
   * The layouts the layout tabs offer, in the order Lista, Kanban, Tabela; with
   * fewer than two the tabs do not render.
   */
  modes: readonly TasksMode[]
  /**
   * Renders the Responsável filter; called with the chosen person id, or `null`
   * to clear it.
   */
  onAssigneeFilterChange?: (assigneeId: string | null) => void
  /**
   * The kinds of task the Nova tarefa menu offers; without them the button
   * creates at once.
   */
  createOptions: readonly TasksCreateOption[]
  /** The view switcher rendered in the toolbar left slot. */
  left: ReactNode
  /**
   * Renders the Nova tarefa button; called with the chosen kind id, or with no
   * argument when the button has no menu.
   */
  onCreate?: (optionId?: string) => void
  /** Renders Salvar preferência at the end of Exibição; called when chosen. */
  onSavePreference?: () => void
  /** Called when the Agrupamento submenu changes the grouping. */
  onGroupByChange: (groupBy: TasksGroupBy | null) => void
  /**
   * Renders the Projeto filter; called with the chosen kind id, or `null` to
   * clear it.
   */
  onKindFilterChange?: (kindId: string | null) => void
  /** Called when the layout tabs change the layout. */
  onModeChange: (mode: TasksMode) => void
  /**
   * Renders the Prioridade filter; called with the chosen priority, or `null`
   * to clear it.
   */
  onPriorityFilterChange?: (priority: TasksPriorityFilter | null) => void
  /** Called when the Ordenação submenu changes the sort. */
  onSortChange?: (sort: TasksSort) => void
  /**
   * Renders the Status filter; called with the chosen status, or `null` to
   * clear it.
   */
  onStatusFilterChange?: (status: TasksStatus | null) => void
  /**
   * Called with the new list when the Colunas submenu changes the visible
   * columns.
   */
  onVisibleColumnsChange?: (columns: TasksColumnId[]) => void
  /**
   * The people: the options of Responsáveis in a row, in the filter and in the
   * action bar.
   */
  people: readonly TasksPerson[]
  /**
   * The active Prioridade filter, `none` for tasks without one; `null` when
   * off.
   */
  priorityFilter: TasksPriorityFilter | null
  /** The active sort. */
  sort: TasksSort
  /** The sorts the Ordenação submenu offers; it needs `onSortChange`. */
  sorts: readonly TasksSort[]
  /** The active Status filter, `null` when off. */
  statusFilter: TasksStatus | null
  /** The Exibição menu as data; built from the other props when absent. */
  viewSettingsSchema?: TasksViewSettingsSchema
  /**
   * The columns shown in the Tabela and in a list row; the title always stays.
   */
  visibleColumns: ReadonlySet<TasksColumnId>
}

const sortIcons = {
  due: 'calendar',
  kind: 'project',
  priority: 'priority',
  title: 'text',
  updated: 'recent',
} as const satisfies Record<TasksSort, string>

const choose = <TValue extends string>(values: readonly TValue[], value: string | null): TValue | null =>
  value === null ? null : (values.find((item) => item === value) ?? null)

const sameIds = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((id) => b.includes(id))

const tasksFilterOrder: readonly TasksFilterId[] = ['status', 'priority', 'assignee', 'kind']

function TasksCreateAction({
  label,
  onCreate,
  options,
}: Readonly<{
  label: string
  onCreate: (optionId?: string) => void
  options: readonly TasksCreateOption[]
}>) {
  if (options.length === 0) return <Action label={label} onClick={() => onCreate()} />

  return (
    <Menu>
      <MenuTrigger render={<ToolbarButton render={<Button type="button" />} />}>
        {label}
        <CaretDownIcon aria-hidden="true" />
      </MenuTrigger>
      <MenuPopup align="end">
        {options.map((option) => (
          <MenuItem key={option.id} onClick={() => onCreate(option.id)}>
            {option.icon}
            {option.label}
          </MenuItem>
        ))}
      </MenuPopup>
    </Menu>
  )
}

/**
 * Toolbar of `Tasks`: the view switcher on the left and the controls (view
 * settings menu and the create button) on the right. The block builds it from
 * its own props, so it is not meant to be mounted alone.
 */
export function TasksToolbar({
  assigneeFilter,
  createOptions,
  filters,
  groupBy,
  groupBys,
  kanbanGroupBy,
  kindFilter,
  kinds,
  labels,
  left,
  loading,
  mode,
  modes,
  onAssigneeFilterChange,
  onCreate,
  onGroupByChange,
  onKindFilterChange,
  onModeChange,
  onPriorityFilterChange,
  onSavePreference,
  onSortChange,
  onStatusFilterChange,
  onVisibleColumnsChange,
  people,
  priorityFilter,
  sort,
  sorts,
  statusFilter,
  viewSettingsSchema,
  visibleColumns,
}: Readonly<TasksToolbarProps>) {
  const showStatus = filters.includes('status') && Boolean(onStatusFilterChange)
  const showPriority = filters.includes('priority') && Boolean(onPriorityFilterChange)
  const showAssignee = filters.includes('assignee') && Boolean(onAssigneeFilterChange) && people.length > 0
  const showKind = filters.includes('kind') && Boolean(onKindFilterChange) && kinds.length > 0
  const showSort = Boolean(onSortChange) && sorts.length > 0
  const canToggleColumns = Boolean(onVisibleColumnsChange)
  const schema = useMemo(
    () =>
      viewSettingsSchema ??
      createTasksViewSettings({
        columns: {
          datatable: canToggleColumns ? tasksTableToggleableColumns : [],
          list: canToggleColumns ? tasksListToggleableColumns : [],
        },
        filters: tasksFilterOrder.filter(
          (id) =>
            (id === 'status' && showStatus) ||
            (id === 'priority' && showPriority) ||
            (id === 'assignee' && showAssignee) ||
            (id === 'kind' && showKind),
        ),
        groupBys,
        kanbanGroupBys: tasksKanbanGroupBys,
        labels,
        modes,
      }),
    [canToggleColumns, groupBys, labels, modes, showAssignee, showKind, showPriority, showStatus, viewSettingsSchema],
  )
  const toggleableOf = (layout: TasksMode) => {
    const ids = resolveViewSettingsLayout(schema, layout).fields?.fields ?? []
    return tasksColumnIds.filter((column) => ids.some((field) => field.id === column))
  }
  const layoutValue = (layout: TasksMode) => ({
    assignee: assigneeFilter,
    columns: toggleableOf(layout).filter((id) => visibleColumns.has(id)),
    groupBy: layout === 'kanban' ? kanbanGroupBy : (groupBy ?? tasksNoGroup),
    kind: kindFilter,
    priority: priorityFilter,
    sort,
    status: statusFilter,
  })
  const value: ViewSettingsValue<typeof schema> = {
    layouts: {
      datatable: layoutValue('datatable'),
      kanban: layoutValue('kanban'),
      list: layoutValue('list'),
    },
    mode,
  }
  const options = {
    assignee: showAssignee
      ? people.map((person): ViewSettingsSchemaOption => ({
          icon: 'userCircle',
          label: person.label,
          value: person.id,
        }))
      : undefined,
    kind: showKind
      ? kinds.map((kind): ViewSettingsSchemaOption => ({
          icon: 'project',
          label: kind.label,
          value: kind.id,
        }))
      : undefined,
    priority: showPriority
      ? tasksPriorityFilters.map((priority): ViewSettingsSchemaOption => ({
          appearance: { kind: 'priority', value: priority },
          label: priority === 'none' ? labels.noPriority : labels.priorities[priority],
          value: priority,
        }))
      : undefined,
    sort: showSort
      ? sorts.map((item): ViewSettingsSchemaOption => ({
          icon: sortIcons[item],
          label: labels.sorts[item],
          value: item,
        }))
      : undefined,
    status: showStatus
      ? tasksStatuses.map((status): ViewSettingsSchemaOption => ({
          appearance: { kind: 'status', value: status },
          label: labels.statuses[status],
          value: status,
        }))
      : undefined,
  }

  return (
    <CollectionToolbar
      aria-label={labels.toolbar}
      className="min-h-14 flex-wrap gap-y-3"
      left={left}
      right={
        loading ? undefined : (
          <>
            <ViewSettingsMenu
              icons={dataCollectionModeIcons}
              onSavePreference={onSavePreference ? () => onSavePreference() : undefined}
              onValueChange={(next, details) => {
                if (details.reason === 'mode') {
                  onModeChange(next.mode)
                  return
                }
                const before = layoutValue(mode)
                const after = next.layouts[next.mode]
                if (after.status !== before.status) {
                  onStatusFilterChange?.(choose(tasksStatuses, after.status))
                }
                if (after.priority !== before.priority) {
                  onPriorityFilterChange?.(choose(tasksPriorityFilters, after.priority))
                }
                if (after.assignee !== before.assignee) {
                  onAssigneeFilterChange?.(after.assignee)
                }
                if (after.kind !== before.kind) {
                  onKindFilterChange?.(after.kind)
                }
                if (after.groupBy !== before.groupBy) {
                  onGroupByChange(choose(groupBys, after.groupBy === tasksNoGroup ? null : after.groupBy))
                }
                const nextSort = choose(sorts, after.sort)
                if (after.sort !== before.sort && nextSort) {
                  onSortChange?.(nextSort)
                }
                if (!sameIds(after.columns, before.columns)) {
                  onVisibleColumnsChange?.(
                    tasksColumnIds.filter((column) =>
                      toggleableOf(next.mode).includes(column)
                        ? after.columns.includes(column)
                        : visibleColumns.has(column),
                    ),
                  )
                }
              }}
              options={options}
              schema={schema}
              value={value}
            />
            {onCreate ? <TasksCreateAction label={labels.create} onCreate={onCreate} options={createOptions} /> : null}
          </>
        )
      }
    />
  )
}
