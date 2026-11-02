import type { Auth } from '@tc96/auth'
import type { Database } from '@tc96/database'
import {
  addChecklistItem,
  archiveTask,
  checklistItemBody,
  checklistItemParams,
  checklistItemPatchBody,
  checklistItemResponse,
  createTask,
  createTaskBody,
  getTask,
  listChecklist,
  listTasks,
  listTasksQuery,
  removeChecklistItem,
  taskParams,
  taskResponse,
  unarchiveTask,
  updateChecklistItem,
  updateTask,
  updateTaskBody,
} from '@tc96/tasks'
import { Elysia, t } from 'elysia'
import { z } from 'zod'
import type { Adapters } from '../../adapters'
import { problem, problemSchema } from '../../utils/problem'
import { workspacePlugin } from '../../utils/workspace'
import { tagsField, withTags, withTagsOne } from '../tags/attach'

// Another workspace's task, a restricted one the caller cannot read and an unknown id are the same answer (AC-13,
// AC-25): one body, no id in it.
const notFound = () => problem(404, 'Task not found')
const forbidden = () => problem(403, 'Forbidden', { code: 'forbidden' })
const creatorOnly = () => problem(403, 'Only the creator may do this', { code: 'creator-only' })
const unknownAssignee = () =>
  problem(422, 'Invalid request', {
    code: 'unknown-assignee',
    errors: [{ path: ['assigneeUserId'], message: 'Invalid value' }],
  })
const checklistFull = () => problem(422, 'Invalid request', { code: 'checklist-full' })
const invalidSchedule = () =>
  problem(422, 'Invalid request', {
    code: 'invalid-schedule',
    detail: "The change conflicts with the task's stored dates, recurrence or reminders",
  })

// The table's own checks (an end before the start of the merged row) surface as a Postgres check violation.
const isCheckViolation = (error: unknown): boolean => {
  let current: unknown = error
  for (let depth = 0; current && typeof current === 'object' && depth < 4; depth++) {
    const { code, errno, cause } = current as { code?: unknown; errno?: unknown; cause?: unknown }
    if (code === '23514' || errno === '23514') return true
    current = cause
  }
  return false
}

const problems = { 401: problemSchema, 403: problemSchema }

// A task leaves with its tags (AC-41).
const taskWithTags = taskResponse.extend(tagsField)

/**
 * Tasks: every active member reads the workspace's tasks, a restricted one only its creator and assignee (AC-25).
 * The creator and the assignee change a task and its checklist; the assignee, the visibility and the archive are the
 * creator's alone (AC-26, AC-29). There is no delete route for a task: it is archived (AC-27, ADR-0002 rule 6).
 */
export const tasksModule = (db: Database, auth: Auth, adapters: Adapters) =>
  new Elysia({ prefix: '/tasks', detail: { tags: ['tasks'] } })
    .use(workspacePlugin(db, auth))
    .get(
      '',
      async ({ userId, organizationId, query }) => {
        const scope = { userId, organizationId }
        const { items, total } = await listTasks(db, scope, query)
        return { items: await withTags(db, scope, adapters.task, 'task', items), total }
      },
      {
        workspace: true,
        query: listTasksQuery,
        response: { 200: z.object({ items: z.array(taskWithTags), total: z.number().int() }), ...problems },
        detail: { summary: 'The tasks the caller reads, archived ones left out by default', operationId: 'listTasks' },
      },
    )
    .post(
      '',
      async ({ userId, organizationId, body, set, status }) => {
        const created = await createTask(db, { userId, organizationId }, body)
        if (created === 'unknown-assignee') return status(422, unknownAssignee())
        set.headers.location = `/tasks/${created.id}`
        return status(201, { ...created, tags: [] })
      },
      {
        workspace: true,
        body: createTaskBody,
        response: { 201: taskWithTags, ...problems, 422: problemSchema },
        detail: { summary: 'Create a task', operationId: 'createTask' },
      },
    )
    .get(
      '/:id',
      async ({ userId, organizationId, params: { id }, status }) => {
        const task = await getTask(db, { userId, organizationId }, id)
        if (task === 'not-found') return status(404, notFound())
        return status(200, await withTagsOne(db, { userId, organizationId }, adapters.task, 'task', task))
      },
      {
        workspace: true,
        params: taskParams,
        response: { 200: taskWithTags, ...problems, 404: problemSchema },
        detail: { summary: 'Open a task the caller reads', operationId: 'getTask' },
      },
    )
    .patch(
      '/:id',
      async ({ userId, organizationId, params: { id }, body, status }) => {
        const outcome = await updateTask(db, { userId, organizationId }, id, body).catch((error: unknown) => {
          if (isCheckViolation(error)) return 'invalid-schedule' as const
          throw error
        })
        if (outcome === 'forbidden') return status(403, forbidden())
        if (outcome === 'creator-only') return status(403, creatorOnly())
        if (outcome === 'not-found') return status(404, notFound())
        if (outcome === 'unknown-assignee') return status(422, unknownAssignee())
        if (outcome === 'invalid-schedule') return status(422, invalidSchedule())
        return status(200, await withTagsOne(db, { userId, organizationId }, adapters.task, 'task', outcome))
      },
      {
        workspace: true,
        params: taskParams,
        body: updateTaskBody,
        response: { 200: taskWithTags, ...problems, 404: problemSchema, 422: problemSchema },
        detail: { summary: 'Change a task (creator and assignee)', operationId: 'updateTask' },
      },
    )
    .post(
      '/:id/archive',
      async ({ userId, organizationId, params: { id }, status }) => {
        const outcome = await archiveTask(db, { userId, organizationId }, id)
        if (outcome === 'forbidden') return status(403, forbidden())
        if (outcome === 'creator-only') return status(403, creatorOnly())
        if (outcome === 'not-found') return status(404, notFound())
        return status(200, await withTagsOne(db, { userId, organizationId }, adapters.task, 'task', outcome))
      },
      {
        workspace: true,
        params: taskParams,
        response: { 200: taskWithTags, ...problems, 404: problemSchema },
        detail: { summary: 'Archive a task (creator only)', operationId: 'archiveTask' },
      },
    )
    .post(
      '/:id/unarchive',
      async ({ userId, organizationId, params: { id }, status }) => {
        const outcome = await unarchiveTask(db, { userId, organizationId }, id)
        if (outcome === 'forbidden') return status(403, forbidden())
        if (outcome === 'creator-only') return status(403, creatorOnly())
        if (outcome === 'not-found') return status(404, notFound())
        return status(200, await withTagsOne(db, { userId, organizationId }, adapters.task, 'task', outcome))
      },
      {
        workspace: true,
        params: taskParams,
        response: { 200: taskWithTags, ...problems, 404: problemSchema },
        detail: { summary: 'Bring an archived task back (creator only)', operationId: 'unarchiveTask' },
      },
    )
    .get(
      '/:id/checklist',
      async ({ userId, organizationId, params: { id }, status }) => {
        const items = await listChecklist(db, { userId, organizationId }, id)
        if (items === 'not-found') return status(404, notFound())
        return status(200, items)
      },
      {
        workspace: true,
        params: taskParams,
        response: { 200: z.array(checklistItemResponse), ...problems, 404: problemSchema },
        detail: { summary: 'The checklist of a task, in the order the items were added', operationId: 'listChecklist' },
      },
    )
    .post(
      '/:id/checklist',
      async ({ userId, organizationId, params: { id }, body, status }) => {
        const outcome = await addChecklistItem(db, { userId, organizationId }, id, body)
        if (outcome === 'forbidden') return status(403, forbidden())
        if (outcome === 'not-found') return status(404, notFound())
        if (outcome === 'checklist-full') return status(422, checklistFull())
        return status(201, outcome)
      },
      {
        workspace: true,
        params: taskParams,
        body: checklistItemBody,
        response: { 201: checklistItemResponse, ...problems, 404: problemSchema, 422: problemSchema },
        detail: { summary: 'Add an item at the end of the checklist', operationId: 'addChecklistItem' },
      },
    )
    .patch(
      '/:id/checklist/:itemId',
      async ({ userId, organizationId, params: { id, itemId }, body, status }) => {
        const outcome = await updateChecklistItem(db, { userId, organizationId }, { taskId: id, itemId }, body)
        if (outcome === 'forbidden') return status(403, forbidden())
        if (outcome === 'not-found') return status(404, notFound())
        return status(200, outcome)
      },
      {
        workspace: true,
        params: checklistItemParams,
        body: checklistItemPatchBody,
        response: { 200: checklistItemResponse, ...problems, 404: problemSchema, 422: problemSchema },
        detail: { summary: 'Rename, complete or reopen a checklist item', operationId: 'updateChecklistItem' },
      },
    )
    .delete(
      '/:id/checklist/:itemId',
      async ({ userId, organizationId, params: { id, itemId }, status }) => {
        const outcome = await removeChecklistItem(db, { userId, organizationId }, { taskId: id, itemId })
        if (outcome === 'forbidden') return status(403, forbidden())
        if (outcome === 'not-found') return status(404, notFound())
        return status(204, undefined)
      },
      {
        workspace: true,
        params: checklistItemParams,
        response: { 204: t.Void(), ...problems, 404: problemSchema },
        detail: { summary: 'Remove a checklist item', operationId: 'removeChecklistItem' },
      },
    )
