import type { CollectionLayout } from '@tc96/ui/patterns/collection/core'

export type TasksMode = Extract<CollectionLayout, 'datatable' | 'kanban' | 'list'>

export type TasksGroupBy = 'priority' | 'kind' | 'status'

export type TasksKanbanGroupBy = Extract<TasksGroupBy, 'priority' | 'status'>

export type TasksFilterId = 'assignee' | 'priority' | 'kind' | 'status'

export type TasksColumnId =
  'assignees' | 'creator' | 'due' | 'priority' | 'kind' | 'status' | 'tags' | 'title' | 'updated'
