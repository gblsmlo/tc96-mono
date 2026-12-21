import type { PropertyTone } from '@tc96/ui/property-meta'
import type { DataCollectionPerson } from '../shared/collection/types'
import type { DataPriority } from '../shared/properties/data-priority'

export type TasksStatus = 'canceled' | 'done' | 'in-progress' | 'todo'

export type TasksPriority = DataPriority

/** A priority, or `none` for the tasks without one: the Prioridade filter and selection action offer it. */
export type TasksPriorityChoice = TasksPriority | 'none'

export type TasksSort = 'due' | 'kind' | 'priority' | 'title' | 'updated'

export type TasksCreateOption = 'checklist' | 'from-template' | 'task'

export type TasksPerson = DataCollectionPerson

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
  /** Drawn only by a definition that declares `record.subRecords` on `subtasks`, as Tasks2 does. */
  subtasks?: TasksTask[]
  tagIds: string[]
  title: string
  updatedAt: string
}

/** A task as `tasksDefinition` lists it: `completed` mirrors the Concluído status, so the sub-task count and checklist read it. `tasksRowOf` builds it. */
export interface TasksRow extends TasksTask {
  readonly completed: boolean
  subtasks?: TasksRow[]
}

export interface TasksPartsOptions {
  /** Draws a toggle before each title that marks the task Concluído, or A fazer again when it is done. */
  readonly completable?: boolean
  /** ISO instant Atualizada measures today against; without it, the time of the render. */
  readonly now?: string
  /** The tag catalog: the tags a task shows and the Tags picker offers. */
  readonly tags: readonly TasksTag[]
}
