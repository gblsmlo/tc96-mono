import { authPlugin, forbiddenProblemSchema } from '@tc96/auth-api'
import type { Auth } from '@tc96/auth-config'
import { createTask, getTask, listTasks, type TasksGateway, updateTask } from '@tc96/tasks'
import { Elysia } from 'elysia'
import { sessionSecurity } from '../../utils/openapi'
import { problem, problemSchema } from '../../utils/problem'
import { TasksModel } from './model'

const notFound = (id: number) => problem(404, 'Task not found', { detail: `No task with id ${id}` })

/**
 * The tasks controller: one Elysia instance with the routes, and nothing else. Each handler validates through the
 * model, calls a use-case of `@tc96/tasks` with the gateway the composition root built (`app.ts`, ADR-0011) and what
 * it destructured, and turns the answer into a status. Every expected failure is returned with `status()`, so Eden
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
export const tasksModule = (tasks: TasksGateway, auth: Auth) =>
  new Elysia({ detail: { tags: ['tasks'], security: sessionSecurity } })
    .use(authPlugin(auth))
    .get('/tasks', ({ query, organizationId }) => listTasks(tasks, { ...query, organizationId }), {
      permission: { resource: 'task', action: 'list' },
      query: TasksModel.listQuery,
      response: { 200: TasksModel.page, 401: problemSchema, 403: forbiddenProblemSchema, 422: problemSchema },
      detail: { summary: 'List the tasks of the active organization, paginated', operationId: 'listTasks' },
    })
    .post(
      '/tasks',
      async ({ body, organizationId, set, status }) => {
        const task = await createTask(tasks, { task: body, organizationId })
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
      async ({ params: { id }, organizationId, status }) =>
        (await getTask(tasks, { id, organizationId })) ?? status(404, notFound(id)),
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
      async ({ params: { id }, body, organizationId, status }) =>
        (await updateTask(tasks, { id, organizationId, patch: body })) ?? status(404, notFound(id)),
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
