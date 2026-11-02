import { recordRef } from '@tc96/records/contract/query'
import { idParam } from '@tc96/shared/contract/query'
import { z } from 'zod'

// The table-free surface of the links package: what the admin's browser bundle imports. The write rules live here
// once (ADR-0006); `link.ts` builds the table-bound schemas from the same objects. This file imports only zod and
// the records registry's own table-free contract.

// What a client may set. The workspace is the scope's: the server adds it. A record id is unique across types, so
// the same id on both ends is the same record, which a link never joins (AC-42).
export const linkFieldRules = { from: recordRef, to: recordRef }

export const createRecordLinkInput = z
  .object(linkFieldRules)
  .strict()
  .refine((value) => value.from.id !== value.to.id, { message: 'A record is never linked to itself' })

export const recordLinkParams = z.object({ id: idParam })

export type CreateRecordLinkInput = z.infer<typeof createRecordLinkInput>
export type RecordLinkParams = z.infer<typeof recordLinkParams>
