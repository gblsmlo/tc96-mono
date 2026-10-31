import { recordLinkSelectSchema } from '@tc96/database/schemas'
import { recordRef } from '@tc96/records/contract/query'
import { z } from 'zod'
import { createRecordLinkInput } from './query'

// The door takes the same rule as the input: two records of the workspace, by type and id. The table's own columns
// (`fromRecordId`, `toRecordId`) are what the repository writes after resolving them.
export const createRecordLinkBody = createRecordLinkInput

// What leaves: the link's id and the record at the other end, as seen from the record that was opened. The title
// comes from the other record's adapter; the workspace key and the order of the ends stay inside.
// Never `.strict()`: a 422 would echo the row.
export const recordLinkResponse = z.object({
  id: recordLinkSelectSchema.shape.id,
  other: recordRef.extend({ title: z.string() }),
})

export type CreateRecordLinkBody = z.infer<typeof createRecordLinkBody>
export type RecordLinkResponse = z.infer<typeof recordLinkResponse>
