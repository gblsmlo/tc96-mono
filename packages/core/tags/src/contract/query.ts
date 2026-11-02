import { idParam, idSchema } from '@tc96/shared/contract/query'
import { z } from 'zod'

// The table-free surface of the tags package: what the admin's browser bundle imports. The write rules live here
// once (ADR-0006); `tag.ts` builds the table-bound door schemas from the same objects. This file imports only zod.

// The palette of the catalog; I47 pins it to the `tag_color` enum.
export const tagColors = ['gray', 'red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'pink'] as const

// A record carries at most this many tags (AC-41).
export const MAX_TAGS_PER_RECORD = 20

const collapseWhitespace = (name: string) => name.replace(/\s+/g, ' ').trim()

// The value uniqueness is judged on: trimmed, inner whitespace collapsed, case-folded (AC-40). Pure, and the one the
// server calls to fill `normalizedName`.
export const normalizeTagName = (name: string): string => collapseWhitespace(name).normalize('NFC').toLowerCase()

// What a client may set. The workspace is the scope's, and `normalizedName` and `archivedAt` are the server's.
export const tagFieldRules = {
  // Stored as the user wrote it, trimmed and with inner whitespace collapsed.
  name: z.string().transform(collapseWhitespace).pipe(z.string().min(1).max(40)),
  color: z.enum(tagColors),
  tagIds: z
    .array(idSchema)
    .max(MAX_TAGS_PER_RECORD)
    .refine((ids) => new Set(ids).size === ids.length, { message: 'Send each tag once' }),
}

export const createTagInput = z.object({ name: tagFieldRules.name, color: tagFieldRules.color }).strict()

// A PATCH body that carries nothing would make `set()` throw `No values to set` (DRZ-ZOD-06).
export const updateTagInput = z
  .object({ name: tagFieldRules.name.optional(), color: tagFieldRules.color.optional() })
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'Send at least one field' })

// The whole set of tags a record carries after the write.
export const recordTagsInput = z.object({ tagIds: tagFieldRules.tagIds }).strict()

export const tagParams = z.object({ id: idParam })

export type CreateTagInput = z.infer<typeof createTagInput>
export type UpdateTagInput = z.infer<typeof updateTagInput>
export type RecordTagsInput = z.infer<typeof recordTagsInput>
export type TagParams = z.infer<typeof tagParams>
