import type { CreateTaskBody } from '@tc96/tasks/contract'
import { createApiClient, forbiddenFrom } from '../../users'

/** The created task, or `Forbidden` on a 403 (no active organization). Any other failure throws. */
export async function createTask(body: CreateTaskBody) {
  const { data: task, error } = await createApiClient().tasks.post(body)
  if (error?.status === 403) return forbiddenFrom(error.value)
  if (error) throw error
  return task
}
