import { activityEventResponse, listActivity } from '@tc96/activity'
import type { Auth } from '@tc96/auth'
import type { Database } from '@tc96/database'
import { recordRefParams } from '@tc96/records'
import { ACTIVITY_SUBJECT_TYPES } from '@tc96/records/contract/query'
import { Elysia } from 'elysia'
import { z } from 'zod'
import type { Adapters } from '../../adapters'
import { problem, problemSchema } from '../../utils/problem'
import { workspacePlugin } from '../../utils/workspace'

// A type outside the subjects (a document: its events sit on its target's trail) fails validation, 422 (AC-61).
const activityParams = z.object({
  type: z.enum(ACTIVITY_SUBJECT_TYPES),
  id: recordRefParams.shape.id,
})

// Another workspace's record, an unknown id and one the caller cannot read are the same answer (AC-13).
const notFound = () => problem(404, 'Record not found')

/** The trail of a task, an agenda entry or a note the caller reads, newest first (AC-38). */
export const activityModule = (db: Database, auth: Auth, adapters: Adapters) =>
  new Elysia({ prefix: '/records', detail: { tags: ['activity'] } }).use(workspacePlugin(db, auth)).get(
    '/:type/:id/activity',
    async ({ userId, organizationId, params: { type, id }, status }) => {
      const events = await listActivity(
        db,
        { userId, organizationId },
        { type, id },
        { readable: (ids) => adapters[type].readable(db, { userId, organizationId }, ids) },
      )
      if (events === 'not-found') return status(404, notFound())
      return status(200, events)
    },
    {
      workspace: true,
      params: activityParams,
      response: { 200: z.array(activityEventResponse), 401: problemSchema, 403: problemSchema, 404: problemSchema },
      detail: { summary: "A record's activity trail, newest first", operationId: 'listActivity' },
    },
  )
