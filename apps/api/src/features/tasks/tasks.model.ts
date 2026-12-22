import { createTaskBody, listTasksQuery, taskPage, taskResponse, updateTaskBody } from '@tc96/tasks/contract'
import { z } from 'zod'

/**
 * The model of the tasks module, in the role Elysia gives a model file: the schemas the controller validates with. The
 * shapes of a task come from the tasks package, which derives them from the table (DRZ-ZOD-01), so the contract has
 * one version only (MONO-04).
 *
 * `params` is the one schema written here: the path parameter is a concern of this HTTP door only, not of the package.
 */
export const TasksModel = {
  createBody: createTaskBody,
  updateBody: updateTaskBody,
  listQuery: listTasksQuery,
  params: z.object({ id: z.coerce.number().int().positive() }),
  task: taskResponse,
  page: taskPage,
} as const
