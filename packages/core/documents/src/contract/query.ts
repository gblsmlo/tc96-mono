import { recordRef, recordTypeSchema } from '@tc96/records/contract/query'
import { idParam } from '@tc96/shared/contract/query'
import { z } from 'zod'

// The table-free surface of the documents package: what the admin's browser bundle imports. The write rules live here
// once (ADR-0006); `document.ts` builds the table-bound door schemas from the same objects. This file imports only
// zod and the records registry's own table-free contract.

export const DOCUMENT_QUOTA_BYTES = 5 * 1024 ** 3

// How long an upload URL signed at a reserve stays valid, in seconds: below the storage client's 300 s default, so
// an object cannot be written (or overwritten after a confirm) long after the reserve. The sweep counts from it too.
export const UPLOAD_EXPIRES_IN = 120

// The most `pending` file reservations (upload URL still valid) one member holds in a workspace at once.
export const MAX_OPEN_UPLOADS = 10

// What a client may set, one rule per field. The creator is the session's user and the workspace is the scope's:
// the server adds both, and the status and the confirm time are the server's too.
export const documentFieldRules = {
  name: z.string().trim().min(1).max(255),
  // A link opens in the user's browser, so only `http` and `https` (AC-35).
  url: z.url({ protocol: /^https?$/ }),
  // Declared at the reserve: between nothing and the quota (AC-36).
  sizeBytes: z.number().int().min(0).max(DOCUMENT_QUOTA_BYTES),
  contentType: z.string().trim().min(1).max(255),
  target: recordRef,
}

export const createLinkInput = z
  .object({
    kind: z.literal('link'),
    target: documentFieldRules.target,
    name: documentFieldRules.name,
    url: documentFieldRules.url,
  })
  .strict()

export const reserveFileInput = z
  .object({
    kind: z.literal('file'),
    target: documentFieldRules.target,
    name: documentFieldRules.name,
    sizeBytes: documentFieldRules.sizeBytes,
    contentType: documentFieldRules.contentType,
  })
  .strict()

export const documentParams = z.object({ id: idParam })

// The documents of one record.
export const listDocumentsQuery = z.object({
  recordType: recordTypeSchema,
  recordId: idParam,
})

export type CreateLinkInput = z.infer<typeof createLinkInput>
export type ReserveFileInput = z.infer<typeof reserveFileInput>
export type DocumentParams = z.infer<typeof documentParams>
export type ListDocumentsQuery = z.infer<typeof listDocumentsQuery>
