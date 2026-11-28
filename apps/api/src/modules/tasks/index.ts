import { authPlugin, forbiddenProblemSchema } from '@tc96/auth-api'
import type { Auth } from '@tc96/auth-config'
import { type Database, withOrganization } from '@tc96/database'
import { Elysia } from 'elysia'
import { problem, problemSchema } from '../../utils/problem'
import { TasksModel } from './model'
import { createTask, listTasks, updateTask } from './service'

const notFound = (id: number) => problem(404, 'Task not found', { detail: `No task with id ${id}` })

/**
 * The tasks controller: one Elysia instance with the routes, and nothing else. Each handler validates through the
 * model, calls the service with what it destructured, and turns the answer into a status. Every expected failure is
 * returned with `status()`, so Eden types it.
 *
 * Every route asks for a permission on the `task` resource (`{ permission: { resource: 'task', action } }`), which
 * every role holds (TASKS-01): without a session it answers 401 Problem Details, and without an active organization
 * 403, both before the input is validated. The paths carry `/tasks` themselves, with no module `prefix`, so
 * `authPlugin` keeps its single `/api/auth/*` route.
 *
 * `tasks` is a tenant table: every handler runs the service inside `withOrganization(db, organizationId, ...)`, so the
 * RLS policy sees only the session's active organization, and the service filters by it too. A task of another
 * organization answers 404, as one that does not exist, so its existence does not leak.
 *
 * `test/tasks.test.ts` pins who may, across two organizations and the three roles.
 */
export const tasksModule = (db: Database, auth: Auth) =>
  new Elysia({ detail: { tags: ['tasks'] } })
    .use(authPlugin(auth))
    .get(
      '/tasks',
      ({ query, organizationId }) =>
        withOrganization(db, organizationId, (tx) => listTasks(tx, { ...query, organizationId })),
      {
        permission: { resource: 'task', action: 'list' },
        query: TasksModel.listQuery,
        response: { 200: TasksModel.page, 401: problemSchema, 403: forbiddenProblemSchema, 422: problemSchema },
        detail: { summary: 'List the tasks of the active organization, paginated', operationId: 'listTasks' },
      },
    )
    .post(
      '/tasks',
      async ({ body, organizationId, set, status }) => {
        const task = await withOrganization(db, organizationId, (tx) => createTask(tx, { task: body, organizationId }))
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
    .patch(
      '/tasks/:id',
      async ({ params: { id }, body, organizationId, status }) =>
        (await withOrganization(db, organizationId, (tx) => updateTask(tx, { id, organizationId, patch: body }))) ??
        status(404, notFound(id)),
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
