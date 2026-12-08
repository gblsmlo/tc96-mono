import { defineViewSettings } from '@tc96/ui/patterns/view-settings/components'
import type { TasksColumnId, TasksFilterId, TasksGroupBy, TasksKanbanGroupBy, TasksMode } from './tasks-ids'

export interface TasksViewSettingsLabels {
  clearFilters: string
  columns: Readonly<Record<TasksColumnId, string>>
  filter: string
  filterAll: Readonly<Record<TasksFilterId, string>>
  filterBy: Readonly<Record<TasksFilterId, string>>
  groupBy: string
  groupings: Readonly<Record<TasksGroupBy | 'none', string>>
  layout: string
  layoutBy: string
  modes: Readonly<Record<TasksMode, string>>
  reset: string
  savePreference: string
  showAllColumns: string
  sortBy: string
  visibleColumns: string
}

export interface TasksViewSettingsOffer {
  /** Columns each layout lets the user toggle, in menu order; empty hides the group. */
  columns: Readonly<Record<'datatable' | 'list', readonly TasksColumnId[]>>
  /** Filters on offer; only these count in the trigger and in "Limpar filtros". */
  filters: readonly TasksFilterId[]
  /** Groupings on offer, besides "none"; empty hides the item. */
  groupBys: readonly TasksGroupBy[]
  /** The groupings the Kanban may use, in menu order. */
  kanbanGroupBys: readonly TasksKanbanGroupBy[]
  labels: TasksViewSettingsLabels
  /** Layouts the tabs offer. */
  modes: readonly TasksMode[]
}

const noGroup = 'none' as const

const hidden = { hidden: true } as const

const modeIcons = {
  datatable: 'table',
  kanban: 'kanban',
  list: 'list',
} as const satisfies Record<TasksMode, string>

const groupingIcons = {
  kind: 'project',
  none: 'list',
  priority: 'priority',
  status: 'status',
} as const satisfies Record<TasksGroupBy | typeof noGroup, string>

const columnIcons = {
  assignees: 'user',
  creator: 'user',
  due: 'calendar',
  kind: 'project',
  priority: 'priority',
  status: 'status',
  tags: 'tag',
  title: 'text',
  updated: 'recent',
} as const satisfies Record<TasksColumnId, string>

/**
 * The Exibição menu of `Tasks` as data. A static object cannot hold the block
 * texts the consumer overrides, the layouts and groupings it offers, or the
 * columns each layout lets the user toggle, so the toolbar builds this once
 * per render. Sort and filter options, and the people and kinds, come at
 * runtime through the menu `options`.
 */
export function createTasksViewSettings({
  columns,
  filters,
  groupBys,
  kanbanGroupBys,
  labels,
  modes,
}: Readonly<TasksViewSettingsOffer>) {
  const schemaModes: readonly TasksMode[] = modes.length > 0 ? modes : ['list']
  const groupValues: readonly (TasksGroupBy | typeof noGroup)[] = [noGroup, ...groupBys]
  const groupOptions = groupValues.map((value) => ({
    icon: groupingIcons[value],
    label: labels.groupings[value],
    value,
  }))
  const kanbanGroupOptions = kanbanGroupBys.filter((value) => groupBys.includes(value))
  const kanbanGroupDefault = kanbanGroupOptions[0] ?? noGroup
  const columnFields = [...columns.list, ...columns.datatable.filter((id) => !columns.list.includes(id))].map((id) => ({
    icon: columnIcons[id],
    id,
    label: labels.columns[id],
  }))
  const columnsOf = (mode: TasksMode) => (mode === 'datatable' ? columns.datatable : columns.list)
  const groupByOverride = (mode: TasksMode) => {
    if (groupBys.length === 0) return { groupBy: hidden }
    if (mode !== 'kanban') return { groupBy: {} }
    return kanbanGroupOptions.length === 0 ? { groupBy: hidden } : { groupBy: { options: kanbanGroupOptions } }
  }
  const layoutDefaults = (mode: TasksMode) => ({
    assignee: null,
    columns: columnsOf(mode),
    groupBy: mode === 'kanban' ? kanbanGroupDefault : noGroup,
    kind: null,
    priority: null,
    sort: 'due',
    status: null,
  })

  return defineViewSettings({
    defaults: {
      layouts: {
        datatable: layoutDefaults('datatable'),
        kanban: layoutDefaults('kanban'),
        list: layoutDefaults('list'),
      },
      mode: schemaModes[0] ?? 'list',
    },
    fields: {
      fields: columnFields,
      id: 'columns',
      label: labels.visibleColumns,
      showAllLabel: labels.showAllColumns,
    },
    labels: {
      clearFilters: labels.clearFilters,
      reset: labels.reset,
      savePreference: labels.savePreference,
      trigger: labels.layout,
    },
    layouts: schemaModes.map((layout) => ({
      fields: columnsOf(layout),
      items: groupByOverride(layout),
      layout,
    })),
    modes: schemaModes.map((value) => ({
      icon: modeIcons[value],
      label: labels.modes[value],
      value,
    })),
    sections: [
      {
        id: 'layout',
        items: [
          {
            icon: 'group',
            id: 'groupBy',
            kind: 'single',
            label: labels.groupBy,
            options: groupOptions,
          },
          {
            icon: 'sort',
            id: 'sort',
            kind: 'single',
            label: labels.sortBy,
          },
        ],
        label: labels.layoutBy,
      },
      {
        id: 'filters',
        items: [
          {
            allLabel: labels.filterAll.status,
            countsAsFilter: filters.includes('status'),
            icon: 'status',
            id: 'status',
            kind: 'single',
            label: labels.filterBy.status,
          },
          {
            allLabel: labels.filterAll.priority,
            countsAsFilter: filters.includes('priority'),
            icon: 'priority',
            id: 'priority',
            kind: 'single',
            label: labels.filterBy.priority,
          },
          {
            allLabel: labels.filterAll.assignee,
            countsAsFilter: filters.includes('assignee'),
            icon: 'user',
            id: 'assignee',
            kind: 'single',
            label: labels.filterBy.assignee,
          },
          {
            allLabel: labels.filterAll.kind,
            countsAsFilter: filters.includes('kind'),
            icon: 'project',
            id: 'kind',
            kind: 'single',
            label: labels.filterBy.kind,
          },
        ],
        label: labels.filter,
      },
    ],
    version: 1,
  })
}

/** The menu `createTasksViewSettings` builds. */
export type TasksViewSettingsSchema = ReturnType<typeof createTasksViewSettings>
