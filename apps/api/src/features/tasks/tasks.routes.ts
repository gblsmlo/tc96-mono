import { authPlugin, forbiddenProblemSchema } from '@tc96/auth-api'
import type { Auth } from '@tc96/auth-config'
import type { TasksUseCases } from '@tc96/tasks'
import { Elysia } from 'elysia'
import { sessionSecurity } from '../../utils/openapi'
import { problemSchema } from '../../utils/problem'
import { TasksModel } from './tasks.model'
import { tasksProblem } from './tasks.refusals'

/**
 * The tasks controller: one Elysia instance with the routes, and nothing else. Each handler validates through the
 * model, calls a use-case the composition root built (`app.ts`) with what it destructured, and turns a refusal into a
 * status through `tasksProblem` (`tasks.refusals.ts`). Every expected failure is returned with `status()`, so Eden
 * types it.
 *
 * Every route asks for a permission on the `task` resource (`{ permission: { resource: 'task', action } }`), which
 * every role holds (TASKS-01): without a session it answers 401 Problem Details, and without an active organization
 * 403, both before the input is validated. The paths carry `/tasks` themselves, with no module `prefix`, so
 * `authPlugin` keeps its single `/api/auth/*` route.
 *
 * Every route passes the session's `organizationId` to the use-case; the store isolates the tenant (its own filter, and
 * the RLS policy through `withOrganization`). A task of another organization answers 404, as one that does not exist,
 * so its existence does not leak.
 *
 * `test/tasks.test.ts` pins who may, across two organizations and the three roles.
 */
export const tasksRoutes = (tasks: TasksUseCases, auth: Auth) =>
  new Elysia({ detail: { tags: ['tasks'], security: sessionSecurity } })
    .use(authPlugin(auth))
    .get('/tasks', ({ query, organizationId }) => tasks.listTasks({ ...query, organizationId }), {
      permission: { resource: 'task', action: 'list' },
      query: TasksModel.listQuery,
      response: { 200: TasksModel.page, 401: problemSchema, 403: forbiddenProblemSchema, 422: problemSchema },
      detail: { summary: 'List the tasks of the active organization, paginated', operationId: 'listTasks' },
    })
    .post(
      '/tasks',
      async ({ body, organizationId, set, status }) => {
        const task = await tasks.createTask({ task: body, organizationId })
        set.headers.location = `/tasks/${task.id}`
        return status(201, task)
      },
      {
        permission: { resource: 'task', action: 'create' },
        body: TasksModel.createBody,
        response: {
          201: TasksModel.task,
          400: problemSchema,
          401: problemSchema,
          403: forbiddenProblemSchema,
          422: problemSchema,
        },
        detail: { summary: 'Create a task in the active organization', operationId: 'createTask' },
      },
    )
    .get(
      '/tasks/:id',
      async ({ params: { id }, organizationId, status }) => {
        const task = await tasks.getTask({ id, organizationId })
        if (task) return task
        const refused = tasksProblem('not-found', { id })
        return status(refused.status, refused.body)
      },
      {
        permission: { resource: 'task', action: 'read' },
        params: TasksModel.params,
        response: {
          200: TasksModel.task,
          401: problemSchema,
          403: forbiddenProblemSchema,
          404: problemSchema,
          422: problemSchema,
        },
        detail: { summary: 'Get a task of the active organization by id', operationId: 'getTask' },
      },
    )
    .patch(
      '/tasks/:id',
      async ({ params: { id }, body, organizationId, status }) => {
        const task = await tasks.updateTask({ id, organizationId, patch: body })
        if (task) return task
        const refused = tasksProblem('not-found', { id })
        return status(refused.status, refused.body)
      },
      {
        permission: { resource: 'task', action: 'update' },
        params: TasksModel.params,
        body: TasksModel.updateBody,
        response: {
          200: TasksModel.task,
          400: problemSchema,
          401: problemSchema,
          403: forbiddenProblemSchema,
          404: problemSchema,
          422: problemSchema,
        },
        detail: { summary: 'Rename a task of the active organization or mark it done', operationId: 'updateTask' },
      },
    )
