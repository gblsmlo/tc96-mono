import { createServerFn } from '@tanstack/react-start'
import { updateTaskBody } from '@tc96/tasks/contract'
import { z } from 'zod'
import { updateTask } from '../api/update-task'

// The id beside the package's body: Zod 4 refuses `.extend()` on the refined `updateTaskBody`.
const updateTaskInput = z.object({ id: z.number().int().positive(), patch: updateTaskBody })

export const updateTaskFn = createServerFn({ method: 'POST' })
  .validator(updateTaskInput)
  .handler(async ({ data }) => updateTask(data))
