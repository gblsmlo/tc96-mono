import { createServerFn } from '@tanstack/react-start'
import { createTaskBody, listTasksQuery, updateTaskBody } from '@tc96/tasks/contract'
import { z } from 'zod'
import { createTask, getTask, listTasks, updateTask } from './tasks.server'

// A server function is a public endpoint: each one validates its own input with the package's schema, the same one
// the api validates with.

export const listTasksFn = createServerFn({ method: 'GET' })
  .validator(listTasksQuery)
  .handler(async ({ data }) => listTasks(data))

export const getTaskFn = createServerFn({ method: 'GET' })
  .validator(z.strictObject({ id: z.number().int().positive() }))
  .handler(async ({ data }) => getTask(data.id))

export const createTaskFn = createServerFn({ method: 'POST' })
  .validator(createTaskBody)
  .handler(async ({ data }) => createTask(data))

// The id beside the package's body: Zod 4 refuses `.extend()` on the refined `updateTaskBody`.
const updateTaskInput = z.strictObject({ id: z.number().int().positive(), patch: updateTaskBody })

export const updateTaskFn = createServerFn({ method: 'POST' })
  .validator(updateTaskInput)
  .handler(async ({ data }) => updateTask(data))
