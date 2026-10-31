import { documentInsertSchema, documentSelectSchema } from '@tc96/database/schemas'
import { recordRef } from '@tc96/records/contract/query'
import { z } from 'zod'
import { documentFieldRules } from './query'

// The schemas built on the table. The rules replace the generated fields; `target` stands in for the table's
// `targetRecordId`, which the server resolves after parsing. The client never sends the workspace, the creator,
// the status or the confirm time.
export const createLinkBody = documentInsertSchema
  .pick({ kind: true, name: true, url: true })
  .extend({
    kind: z.literal('link'),
    target: documentFieldRules.target,
    name: documentFieldRules.name,
    url: documentFieldRules.url,
  })
  .strict()

export const reserveFileBody = documentInsertSchema
  .pick({ kind: true, name: true, sizeBytes: true, contentType: true })
  .extend({
    kind: z.literal('file'),
    target: documentFieldRules.target,
    name: documentFieldRules.name,
    sizeBytes: documentFieldRules.sizeBytes,
    contentType: documentFieldRules.contentType,
  })
  .strict()

export const documentBody = z.discriminatedUnion('kind', [createLinkBody, reserveFileBody])

// What leaves: not the workspace key nor the target's column; the target is a ref and the creator is who. Never
// `.strict()`: a 422 would echo the row.
export const documentResponse = documentSelectSchema
  .pick({
    id: true,
    kind: true,
    status: true,
    name: true,
    url: true,
    sizeBytes: true,
    contentType: true,
    confirmedAt: true,
    createdAt: true,
  })
  .extend({ target: recordRef, createdBy: z.object({ id: z.number().int().positive(), name: z.string() }) })

// The reserve of a file also hands out where to upload it.
export const reservedDocumentResponse = documentResponse.extend({ uploadUrl: z.string() })

export const downloadResponse = z.object({ url: z.string() })

export type DocumentBody = z.infer<typeof documentBody>
export type DocumentResponse = z.infer<typeof documentResponse>
export type ReservedDocumentResponse = z.infer<typeof reservedDocumentResponse>
export type DownloadResponse = z.infer<typeof downloadResponse>
