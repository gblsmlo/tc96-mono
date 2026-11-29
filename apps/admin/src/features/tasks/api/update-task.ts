import { createServerFn } from '@tanstack/react-start'
import { updateTaskBody, type UpdateTaskBody } from '@tc96/tasks/contract'
import { z } from 'zod'
import { createApiClient, forbiddenFrom } from '../../users'

// The id beside the package's body: Zod 4 refuses `.extend()` on the refined `updateTaskBody`.
const updateTaskInput = z.object({ id: z.number().int().positive(), patch: updateTaskBody })

export const updateTaskFn = createServerFn({ method: 'POST' })
  .validator(updateTaskInput)
  .handler(async ({ data }) => updateTask(data))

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
