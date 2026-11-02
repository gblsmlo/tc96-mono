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

// How long after its URL expired a reservation may still be mid-PUT, in seconds. A PUT that starts before the URL
// expires can run for as long as the bytes take to arrive (a file is up to `DOCUMENT_QUOTA_BYTES`), and the bucket
// counts the expiry at the start of the request, not at its end. The sweep acts on a reservation only once its URL
// expired this long ago, so no object can land after the pass that settled it: the row is neither removed under a
// running PUT nor re-stat-ed before the PUT ends. The same slack covers the gap between the reserve's transaction (the
// clock the expiry is counted from) and the api signing the URL, and clock skew. An object that still lands later (a
// PUT longer than this) has no row, or a stale size, and the workspace reconcile corrects it.
export const UPLOAD_PUT_GRACE = 60 * 60

// When the sweep may settle a reservation, counted from its creation: the URL's expiry plus the grace.
export const UPLOAD_SETTLE_AFTER = UPLOAD_EXPIRES_IN + UPLOAD_PUT_GRACE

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
