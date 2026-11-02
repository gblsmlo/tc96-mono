import { savedViewInsertSchema, savedViewSelectSchema } from '@tc96/database/schemas'
import type { z } from 'zod'
import { checkSortField, savedViewConfiguration, savedViewFieldRules } from './query'

// The schemas built on the table. The rules replace the generated fields.
// The client never sends `organizationId` or `ownerUserId`: the server adds them after parsing.
export const createSavedViewBody = savedViewInsertSchema
  .pick({ name: true, collection: true, configuration: true })
  .extend({
    name: savedViewFieldRules.name,
    collection: savedViewFieldRules.collection,
    configuration: savedViewFieldRules.configuration,
  })
  .strict()
  .superRefine(checkSortField)

export const renameSavedViewBody = savedViewInsertSchema
  .pick({ name: true })
  .extend({ name: savedViewFieldRules.name })
  .strict()

// What leaves: not the workspace key nor the owner (a member sees only their own). The configuration is read through
// the same schema the read uses. Never `.strict()`: a 422 would echo the row.
export const savedViewResponse = savedViewSelectSchema
  .pick({ id: true, name: true, collection: true })
  .extend({ configuration: savedViewConfiguration })

export type CreateSavedViewBody = z.infer<typeof createSavedViewBody>
export type RenameSavedViewBody = z.infer<typeof renameSavedViewBody>
export type SavedViewResponse = z.infer<typeof savedViewResponse>
