import type { UpdateTaskBody } from '@tc96/tasks/contract'
import { createApiClient, forbiddenFrom } from '../../users'

/**
 * The updated task, or an expected refusal as a value: `'not-found'` on a 404 (the task is not of the active
 * organization), `Forbidden` on a 403. Any other failure throws.
 */
export async function updateTask({ id, patch }: { id: number; patch: UpdateTaskBody }) {
  const { data: task, error } = await createApiClient().tasks({ id }).patch(patch)
  if (error?.status === 404) return 'not-found' as const
  if (error?.status === 403) return forbiddenFrom(error.value)
  if (error) throw error
  return task
}
