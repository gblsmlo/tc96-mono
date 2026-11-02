import type { TaskResponse } from '@tc96/tasks/contract'

/**
 * Whether a task is overdue: its deadline is before `now` and it is neither completed nor canceled. Nothing else
 * counts: a start that passed with no deadline is not overdue (AC-28, AC-58). A deadline equal to `now` is not
 * past yet.
 */
export function isTaskOverdue(task: Pick<TaskResponse, 'dueAt' | 'status'>, now: Date = new Date()): boolean {
  if (!task.dueAt) return false
  if (task.status === 'completed' || task.status === 'canceled') return false
  return new Date(task.dueAt).getTime() < now.getTime()
}
