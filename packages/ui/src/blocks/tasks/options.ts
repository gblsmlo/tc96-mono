import type {
  TasksCreateOption,
  TasksPriority,
  TasksPriorityChoice,
  TasksRow,
  TasksSort,
  TasksStatus,
  TasksTask,
} from './types'

export const tasksStatuses = ['todo', 'in-progress', 'done', 'canceled'] as const satisfies readonly TasksStatus[]

export const tasksPriorities = ['urgent', 'high', 'medium', 'low'] as const satisfies readonly TasksPriority[]

export const tasksPriorityChoices = [...tasksPriorities, 'none'] as const satisfies readonly TasksPriorityChoice[]

export const tasksSorts = ['due', 'updated', 'priority', 'title', 'kind'] as const satisfies readonly TasksSort[]

export const tasksCreateOptions = ['task', 'checklist', 'from-template'] as const satisfies readonly TasksCreateOption[]

export function tasksRowOf(task: TasksTask): TasksRow {
  const { subtasks, ...fields } = task
  return {
    ...fields,
    completed: task.status === 'done',
    ...(subtasks ? { subtasks: subtasks.map(tasksRowOf) } : {}),
  }
}
