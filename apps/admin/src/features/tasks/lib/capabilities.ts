import type { TaskResponse } from '@tc96/tasks/contract'

/**
 * What the viewer may do on a task, as the api decides it (AC-25, AC-26, AC-29): the creator and the assignee change
 * the task and its checklist; only the creator changes the visibility and the assignee, or archives. The UI only
 * mirrors this to show the right controls, and the api's answer stays the authority.
 */
export type TaskCapabilities = { canEdit: boolean; isCreator: boolean }

export function taskCapabilities(
  task: Pick<TaskResponse, 'createdByUserId' | 'assigneeUserId'>,
  viewerId: number,
): TaskCapabilities {
  const isCreator = task.createdByUserId === viewerId
  return { isCreator, canEdit: isCreator || task.assigneeUserId === viewerId }
}
