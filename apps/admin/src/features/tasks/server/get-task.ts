import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { getTask } from '../api/get-task'

export const getTaskFn = createServerFn({ method: 'GET' })
  .validator(z.object({ id: z.number().int().positive() }))
  .handler(async ({ data }) => getTask(data.id))
