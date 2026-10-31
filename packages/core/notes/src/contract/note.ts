import { noteInsertSchema, noteSelectSchema, noteUpdateSchema } from '@tc96/database/schemas'
import { richTextSchema } from '@tc96/shared'
import type { z } from 'zod'
import { noteFieldRules } from './query'

// The schemas built on the table. The rules replace the generated fields; the body is narrowed further here to the
// full Plate rich text, which query.ts cannot import. Rich text round-trips unchanged (AC-31).
const body = richTextSchema

// The client never sends `organizationId` or `ownerUserId`: the server adds them after parsing.
export const createNoteBody = noteInsertSchema
  .pick({ title: true, body: true })
  .extend({ title: noteFieldRules.title, body })
  .strict()

export const updateNoteBody = noteUpdateSchema
  .pick({ title: true, body: true })
  .extend({ title: noteFieldRules.title.optional(), body: body.optional() })
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'Send at least one field' })

// What leaves: not the workspace key; the author stays, so the admin can tell who may change it (AC-60).
// Never `.strict()`: a 422 would echo the row.
export const noteResponse = noteSelectSchema.omit({ organizationId: true }).extend({ body })

export type CreateNoteBody = z.infer<typeof createNoteBody>
export type UpdateNoteBody = z.infer<typeof updateNoteBody>
export type NoteResponse = z.infer<typeof noteResponse>
