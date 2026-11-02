import { createServerFn } from '@tanstack/react-start'
import { getRequestHeader } from '@tanstack/react-start/server'
import { createLinkInput, documentParams, listDocumentsQuery, reserveFileInput } from '@tc96/documents/contract/query'
import { settle, settleRead } from '../../core'
import { createApiClient, serverEnv } from '../../core/server'

// The server functions of the documents group: each builds the api client with the request's cookie, so the cookie
// and `API_URL` never reach the browser, and answers `Settled` so the problem's `status` and `code` survive the
// boundary. No file bytes pass through any of them: a reserve answers a signed URL, the browser PUTs the object
// straight to the bucket, and a confirm names only the document's id (ADR-0003 Decision).

const client = () => createApiClient(getRequestHeader('cookie'), serverEnv().API_URL)

export const listDocumentsFn = createServerFn({ method: 'GET' })
  .validator(listDocumentsQuery)
  .handler(async ({ data }) => settleRead(await client().documents.get({ query: data })))

export const attachLinkFn = createServerFn({ method: 'POST' })
  .validator(createLinkInput)
  .handler(async ({ data }) => settle(await client().documents.post(data)))

export const reserveFileFn = createServerFn({ method: 'POST' })
  .validator(reserveFileInput)
  .handler(async ({ data }) => settle(await client().documents.post(data)))

export const confirmDocumentFn = createServerFn({ method: 'POST' })
  .validator(documentParams)
  .handler(async ({ data }) => settle(await client().documents({ id: data.id }).confirm.post()))

export const removeDocumentFn = createServerFn({ method: 'POST' })
  .validator(documentParams)
  .handler(async ({ data }) => {
    const result = await client().documents({ id: data.id }).delete()
    // A 204 carries no body: the answer is `true`, or the problem.
    return result.error ? settle(result) : ({ ok: true, data: true } as const)
  })

export const downloadDocumentFn = createServerFn({ method: 'GET' })
  .validator(documentParams)
  .handler(async ({ data }) => settle(await client().documents({ id: data.id }).download.get()))
