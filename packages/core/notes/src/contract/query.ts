import { idParam } from '@tc96/shared/contract/query'
import { z } from 'zod'

// The table-free surface of the notes package: what the admin's browser bundle imports. The write rules live here
// once (ADR-0006); `note.ts` builds the table-bound door schemas from the same objects. This file imports only zod.

// A Plate document is a list of objects; the table-bound contract narrows it to the full rich text schema.
const richTextShape = z.array(z.looseObject({}))

// What a client may set. The author is the session's user and the workspace is the scope's: the server adds both.
export const noteFieldRules = {
  title: z.string().trim().min(1).max(200),
  body: richTextShape,
}

export const createNoteInput = z.object({ title: noteFieldRules.title, body: noteFieldRules.body }).strict()

// A PATCH body that carries nothing would make `set()` throw `No values to set` (DRZ-ZOD-06).
export const updateNoteInput = z
  .object({ title: noteFieldRules.title.optional(), body: noteFieldRules.body.optional() })
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'Send at least one field' })

export const listNotesQuery = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(25),
  offset: z.coerce.number().int().min(0).default(0),
})

export const noteParams = z.object({ id: idParam })

export type CreateNoteInput = z.infer<typeof createNoteInput>
export type UpdateNoteInput = z.infer<typeof updateNoteInput>
export type ListNotesQuery = z.infer<typeof listNotesQuery>
export type NoteParams = z.infer<typeof noteParams>
