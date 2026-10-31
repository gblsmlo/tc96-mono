import { tagInsertSchema, tagSelectSchema, tagUpdateSchema } from '@tc96/database/schemas'
import { z } from 'zod'
import { tagFieldRules } from './query'

// The schemas built on the table. The rules replace the generated fields.
// The client never sends `organizationId`, `normalizedName` or `archivedAt`: the server adds them after parsing.
export const createTagBody = tagInsertSchema
  .pick({ name: true, color: true })
  .extend({ name: tagFieldRules.name, color: tagFieldRules.color })
  .strict()

export const updateTagBody = tagUpdateSchema
  .pick({ name: true, color: true })
  .extend({ name: tagFieldRules.name.optional(), color: tagFieldRules.color.optional() })
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'Send at least one field' })

// The tags of a record are not a column of any table: the same rule as the input.
export const recordTagsBody = z.object({ tagIds: tagFieldRules.tagIds }).strict()

// What leaves: not the workspace key, the normalized name nor the archive marker.
// Never `.strict()`: a 422 would echo the row.
export const tagResponse = tagSelectSchema.pick({ id: true, name: true, color: true })

export type CreateTagBody = z.infer<typeof createTagBody>
export type UpdateTagBody = z.infer<typeof updateTagBody>
export type RecordTagsBody = z.infer<typeof recordTagsBody>
export type TagResponse = z.infer<typeof tagResponse>
