import {
  agendaParams,
  agendaResponse,
  cancelAgendaEntry,
  createAgendaBody,
  createAgendaEntry,
  getAgendaEntry,
  listAgenda,
  listAgendaQuery,
  updateAgendaBody,
  updateAgendaEntry,
} from '@tc96/agenda'
import type { Auth } from '@tc96/auth'
import type { Database } from '@tc96/database'
import { Elysia } from 'elysia'
import { z } from 'zod'
import type { Adapters } from '../../adapters'
import { problem, problemSchema } from '../../utils/problem'
import { workspacePlugin } from '../../utils/workspace'
import { tagsField, withTags, withTagsOne } from '../tags/attach'

// An entry leaves with its tags (AC-41).
const entryWithTags = agendaResponse.extend(tagsField)

// Another workspace's entry and an unknown id are the same answer (AC-13): one body, no id in it.
const notFound = () => problem(404, 'Agenda entry not found')
const forbidden = () => problem(403, 'Forbidden', { code: 'forbidden' })

/**
 * Agenda entries: every active member reads every entry of the workspace, only the organizer changes or cancels
 * one (AC-60). A cancelled entry still opens with its `cancelledAt` (AC-30). There is no delete route: an entry is
 * cancelled, never removed (AC-30, ADR-0002 rule 6).
 */
export const agendaModule = (db: Database, auth: Auth, adapters: Adapters) =>
  new Elysia({ prefix: '/agenda', detail: { tags: ['agenda'] } })
    .use(workspacePlugin(db, auth))
    .get(
      '',
      async ({ userId, organizationId, query }) => {
        const scope = { userId, organizationId }
        const { items } = await listAgenda(db, scope, query)
        return { items: await withTags(db, scope, adapters.agenda_entry, 'agenda_entry', items) }
      },
      {
        workspace: true,
        query: listAgendaQuery,
        response: { 200: z.object({ items: z.array(entryWithTags) }), 401: problemSchema, 403: problemSchema },
        detail: { summary: 'The entries that overlap a window, cancelled ones included', operationId: 'listAgenda' },
      },
    )
    .post(
      '',
      async ({ userId, organizationId, body, set, status }) => {
        const created = await createAgendaEntry(db, { userId, organizationId }, body)
        set.headers.location = `/agenda/${created.id}`
        return status(201, { ...created, tags: [] })
      },
      {
        workspace: true,
        body: createAgendaBody,
        response: { 201: entryWithTags, 401: problemSchema, 403: problemSchema, 422: problemSchema },
        detail: { summary: 'Create an agenda entry', operationId: 'createAgendaEntry' },
      },
    )
    .get(
      '/:id',
      async ({ userId, organizationId, params: { id }, status }) => {
        const entry = await getAgendaEntry(db, { userId, organizationId }, id)
        if (entry === 'not-found') return status(404, notFound())
        return status(
          200,
          await withTagsOne(db, { userId, organizationId }, adapters.agenda_entry, 'agenda_entry', entry),
        )
      },
      {
        workspace: true,
        params: agendaParams,
        response: { 200: entryWithTags, 401: problemSchema, 403: problemSchema, 404: problemSchema },
        detail: { summary: 'Open an agenda entry, cancelled included', operationId: 'getAgendaEntry' },
      },
    )
    .patch(
      '/:id',
      async ({ userId, organizationId, params: { id }, body, status }) => {
        const outcome = await updateAgendaEntry(db, { userId, organizationId }, id, body)
        if (outcome === 'forbidden') return status(403, forbidden())
        if (outcome === 'not-found') return status(404, notFound())
        if (outcome === 'invalid-interval')
          return status(
            422,
            problem(422, 'Invalid request', {
              code: 'invalid-interval',
              errors: [{ path: ['endsAt'], message: 'Invalid value' }],
            }),
          )
        return status(
          200,
          await withTagsOne(db, { userId, organizationId }, adapters.agenda_entry, 'agenda_entry', outcome),
        )
      },
      {
        workspace: true,
        params: agendaParams,
        body: updateAgendaBody,
        response: {
          200: entryWithTags,
          401: problemSchema,
          403: problemSchema,
          404: problemSchema,
          422: problemSchema,
        },
        detail: { summary: 'Change an agenda entry (organizer only)', operationId: 'updateAgendaEntry' },
      },
    )
    .post(
      '/:id/cancel',
      async ({ userId, organizationId, params: { id }, status }) => {
        const outcome = await cancelAgendaEntry(db, { userId, organizationId }, id)
        if (outcome === 'forbidden') return status(403, forbidden())
        if (outcome === 'not-found') return status(404, notFound())
        return status(
          200,
          await withTagsOne(db, { userId, organizationId }, adapters.agenda_entry, 'agenda_entry', outcome),
        )
      },
      {
        workspace: true,
        params: agendaParams,
        response: { 200: entryWithTags, 401: problemSchema, 403: problemSchema, 404: problemSchema },
        detail: { summary: 'Cancel an agenda entry (organizer only)', operationId: 'cancelAgendaEntry' },
      },
    )
