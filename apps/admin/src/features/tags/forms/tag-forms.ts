import { createTagInput, tagFieldRules } from '@tc96/tags/contract/query'
import { z } from 'zod'

/** The create form is the contract's own input: a name and a colour (ADR-0006). */
export const createTagForm = createTagInput
export type CreateTagValues = z.infer<typeof createTagForm>

/** The rename field of a row: the contract's name rule, alone. */
export const tagNameForm = z.object({ name: tagFieldRules.name })
export type TagNameValues = z.infer<typeof tagNameForm>
