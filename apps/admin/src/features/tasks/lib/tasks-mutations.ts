import { mutationOptions } from '@tanstack/react-query'
import type { CreateTaskBody, UpdateTaskBody } from '@tc96/tasks/contract'
import { isForbidden } from '../../core'
import { createTaskFn, updateTaskFn } from '../functions/tasks.functions'
import { tasksQueries } from './tasks-queries'

/**
 * The tasks writes, one server function each. A saved change invalidates every tasks read, and the mutation stays
 * pending until the active read is back; an expected refusal (403, a task of another organization) invalidates nothing.
 */
export const tasksMutations = {
  create: mutationOptions({
    mutationKey: ['tasks', 'create'],
    mutationFn: (body: CreateTaskBody) => createTaskFn({ data: body }),
    onSuccess: (result, _body, _onMutateResult, { client }) =>
      isForbidden(result) ? undefined : client.invalidateQueries({ queryKey: tasksQueries.all }),
  }),
  update: mutationOptions({
    mutationKey: ['tasks', 'update'],
    mutationFn: (input: { id: number; patch: UpdateTaskBody }) => updateTaskFn({ data: input }),
    onSuccess: (result, _input, _onMutateResult, { client }) =>
      result === 'not-found' || isForbidden(result)
        ? undefined
        : client.invalidateQueries({ queryKey: tasksQueries.all }),
  }),
}
