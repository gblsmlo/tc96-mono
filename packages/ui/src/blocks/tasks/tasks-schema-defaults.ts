import { defaultTasksLabels, resolveTasksLabels } from './labels'
import { tasksFilterIds, tasksGroupBys, tasksKanbanGroupBys, tasksModes } from './options'
import { tasksTableToggleableColumns } from './tasks-columns'
import { tasksListToggleableColumns } from './tasks-records'
import { createTasksViewSettings, type TasksViewSettingsOffer } from './tasks-schema-ui'
import type { TasksLabelsOverride } from './types'

/** What a consumer offers in its own Tasks Exibição menu; every field falls back to the block default. */
export type TasksViewSettingsOptions = Partial<Omit<TasksViewSettingsOffer, 'labels'>> & {
  /** Texts of the block, as passed to its `labels`; the keys left out keep the block default. */
  labels?: TasksLabelsOverride
}

/**
 * Builds the Exibição menu of `Tasks` for a consumer's `schema-ui.ts`: only
 * what differs from the block default is passed, and the result is data to
 * hand to `viewSettingsSchema`.
 */
export function defineTasksViewSettings({ labels, ...offer }: Readonly<TasksViewSettingsOptions> = {}) {
  return createTasksViewSettings({
    columns: {
      datatable: tasksTableToggleableColumns,
      list: tasksListToggleableColumns,
    },
    filters: tasksFilterIds,
    groupBys: tasksGroupBys,
    kanbanGroupBys: tasksKanbanGroupBys,
    modes: tasksModes,
    ...offer,
    labels: resolveTasksLabels(defaultTasksLabels, labels),
  })
}

/**
 * The default Exibição menu of `Tasks`, with the default texts, every layout,
 * grouping, filter and toggleable column.
 */
export const tasksViewSettingsSchema = defineTasksViewSettings()
