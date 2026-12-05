import { createServerFn } from '@tanstack/react-start'
import { createTaskBody } from '@tc96/tasks/contract'
import { createTask } from '../api/create-task'

export const createTaskFn = createServerFn({ method: 'POST' })
  .validator(createTaskBody)
  .handler(async ({ data }) => createTask(data))
