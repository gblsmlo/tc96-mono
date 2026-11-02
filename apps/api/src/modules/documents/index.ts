import type { Auth } from '@tc96/auth'
import type { Database } from '@tc96/database'
import {
  confirmDocument,
  createLinkDocument,
  documentBody,
  documentParams,
  documentResponse,
  downloadResponse,
  getDownloadable,
  listDocuments,
  listDocumentsQuery,
  type ReadableOptions,
  removeDocument,
  UPLOAD_EXPIRES_IN,
  reserveFile,
  reservedDocumentResponse,
} from '@tc96/documents'
import { agendaAdapter } from '@tc96/agenda'
import type { StorageClient } from '@tc96/storage'
import { documentKey } from '@tc96/storage'
import { taskAdapter } from '@tc96/tasks'
import { Elysia, ParseError } from 'elysia'
import { z } from 'zod'
import { problem, problemSchema } from '../../utils/problem'
import { requireReadyAccess, workspacePlugin } from '../../utils/workspace'

// Read access follows the target (AC-32): a document of a `restricted` task is as hidden as the task.
const readable: ReadableOptions = {
  readable: {
    task: (db, scope, ids) => taskAdapter.readable(db, scope, ids),
    agenda_entry: (db, scope, ids) => agendaAdapter.readable(db, scope, ids),
  },
}

// Another workspace's document, an unknown id and one the caller may not reach are the same answer (AC-13).
const notFound = () => problem(404, 'Document not found')
const targetNotFound = () => problem(404, 'Target not found')
const storageUnavailable = () =>
  problem(503, 'File storage is not configured', { code: 'storage-unavailable', detail: 'Links still work' })
const quotaExceeded = () => problem(409, 'Workspace storage quota exceeded', { code: 'quota-exceeded' })
const uploadLimit = () => problem(409, 'Too many open uploads', { code: 'upload-limit' })

// The type a download forces, whatever the object was stored with: the uploader declared the stored one (the signed
// upload pins no content type), so it is never trusted back. With `attachment` a browser saves the file, never renders it.
const DOWNLOAD_CONTENT_TYPE = 'application/octet-stream'

// The documents POST routes read a JSON body and nothing else: a form body (files included) is never parsed (ADR-0003,
// the api accepts no file bytes). No content type and no body is no body (the confirm sends none). A throw here
// reaches the app's `onError` as a 400 Problem Details.
// A route's own `parse` replaces the `workspace` macro's, so this one checks access first: a signed-in caller whose
// access is not `ready` is a 403 whatever the body is, and the body is read only for one who may call.
const jsonOnly =
  (db: Database, auth: Auth) =>
  async ({ request }: { request: Request }) => {
    await requireReadyAccess(db, auth, request)
    const type = request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase()
    if (!type) return undefined
    if (type !== 'application/json') throw new ParseError()
    const text = await request.text()
    if (text === '') return {}
    try {
      return JSON.parse(text) as unknown
    } catch {
      throw new ParseError()
    }
  }

/**
 * Documents on tasks and agenda entries. The api accepts no file bytes: a reserve answers a signed upload URL and the
 * browser puts the object straight into the bucket, then asks the api to confirm it against what is stored
 * (ADR-0003). With `storage` null (R2 not configured) the file routes answer 503 and links still work (AC-34, AC-35).
 * Every key signed or stat-ed is `org/<caller's organizationId>/<document id>`, built by `documentKey` from the
 * session's workspace and never from the request. Removal is `DELETE /:id`: the uploader only, the stored object first (ADR-0003).
 */
export const documentsModule = (db: Database, auth: Auth, storage: StorageClient | null) =>
  new Elysia({ prefix: '/documents', detail: { tags: ['documents'] } })
    .use(workspacePlugin(db, auth))
    .get(
      '',
      async ({ userId, organizationId, query, status }) => {
        const found = await listDocuments(
          db,
          { userId, organizationId },
          { type: query.recordType, id: query.recordId },
          readable,
        )
        if (found === 'not-found') return status(404, targetNotFound())
        return status(200, found)
      },
      {
        workspace: true,
        query: listDocumentsQuery,
        response: { 200: z.array(documentResponse), 401: problemSchema, 403: problemSchema, 404: problemSchema },
        detail: { summary: "A record's documents, oldest first", operationId: 'listDocuments' },
      },
    )
    .post(
      '',
      async ({ userId, organizationId, body, status }) => {
        const scope = { userId, organizationId }
        if (body.kind === 'link') {
          const link = await createLinkDocument(db, scope, body, readable)
          if (link === 'target-not-found') return status(404, targetNotFound())
          return status(201, link)
        }
        if (!storage) return status(503, storageUnavailable())
        const reserved = await reserveFile(db, scope, body, readable)
        if (reserved === 'target-not-found') return status(404, targetNotFound())
        if (reserved === 'upload-limit') return status(409, uploadLimit())
        if (reserved === 'quota-exceeded') return status(409, quotaExceeded())
        const uploadUrl = storage.presignUpload(documentKey(organizationId, reserved.id), {
          contentType: body.contentType,
          expiresIn: UPLOAD_EXPIRES_IN,
        })
        return status(201, { ...reserved, uploadUrl })
      },
      {
        workspace: true,
        parse: jsonOnly(db, auth),
        body: documentBody,
        response: {
          // The reserved shape first: a link has no `uploadUrl` and falls through to the plain one.
          201: z.union([reservedDocumentResponse, documentResponse]),
          401: problemSchema,
          403: problemSchema,
          404: problemSchema,
          409: problemSchema,
          422: problemSchema,
          503: problemSchema,
        },
        detail: { summary: 'Reserve a file upload, or attach a link', operationId: 'createDocument' },
      },
    )
    .post(
      '/:id/confirm',
      async ({ userId, organizationId, params: { id }, status }) => {
        if (!storage) return status(503, storageUnavailable())
        const outcome = await confirmDocument(db, { userId, organizationId }, id, storage, readable)
        if (outcome === 'not-found') return status(404, notFound())
        if (outcome === 'already-available')
          return status(409, problem(409, 'Document already available', { code: 'already-available' }))
        if (outcome === 'upload-missing')
          return status(409, problem(409, 'No uploaded object found', { code: 'upload-missing' }))
        if (outcome === 'quota-exceeded') return status(409, quotaExceeded())
        return status(200, outcome)
      },
      {
        workspace: true,
        parse: jsonOnly(db, auth),
        params: documentParams,
        response: {
          200: documentResponse,
          401: problemSchema,
          403: problemSchema,
          404: problemSchema,
          409: problemSchema,
          503: problemSchema,
        },
        detail: {
          summary: 'Confirm an upload against the stored object (uploader only)',
          operationId: 'confirmDocument',
        },
      },
    )
    .get(
      '/:id/download',
      async ({ userId, organizationId, params: { id }, status }) => {
        if (!storage) return status(503, storageUnavailable())
        const found = await getDownloadable(db, { userId, organizationId }, id, readable)
        if (found === 'not-found') return status(404, notFound())
        return status(200, {
          url: storage.presignDownload(found.key, {
            fileName: found.document.name,
            contentType: DOWNLOAD_CONTENT_TYPE,
          }),
        })
      },
      {
        workspace: true,
        params: documentParams,
        response: {
          200: downloadResponse,
          401: problemSchema,
          403: problemSchema,
          404: problemSchema,
          503: problemSchema,
        },
        detail: { summary: 'A short-lived signed download URL', operationId: 'downloadDocument' },
      },
    )
    .delete(
      '/:id',
      async ({ userId, organizationId, params: { id }, status }) => {
        const outcome = await removeDocument(db, { userId, organizationId }, id, { ...readable, storage })
        if (outcome === 'not-found') return status(404, notFound())
        if (outcome === 'forbidden')
          return status(403, problem(403, 'Only the member who attached it removes a document', { code: 'forbidden' }))
        if (outcome === 'storage-unavailable') return status(503, storageUnavailable())
        if (outcome === 'storage-failed')
          return status(502, problem(502, 'The stored file could not be removed', { code: 'storage-failed' }))
        return status(204, undefined)
      },
      {
        workspace: true,
        params: documentParams,
        response: {
          204: z.undefined(),
          401: problemSchema,
          403: problemSchema,
          404: problemSchema,
          500: problemSchema,
          502: problemSchema,
          503: problemSchema,
        },
        detail: { summary: 'Remove a document (uploader only)', operationId: 'removeDocument' },
      },
    )
