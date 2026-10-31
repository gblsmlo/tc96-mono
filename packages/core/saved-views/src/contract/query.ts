import { recordTypeSchema } from '@tc96/records/contract/query'
import { z } from 'zod'

// The table-free surface of the saved-views package: what the admin's browser bundle imports. The write rules live
// here once (ADR-0006); `saved-view.ts` builds the table-bound door schemas from the same objects. This file imports
// only zod.

// A collection is a record type, named by the registry and never written here (ADR-0002 §3, I04). Which types a view
// may be saved on (task, agenda entry, note) is the repository's rule.

// The filter keys a configuration may carry, across collections; a key outside the list is dropped on read.
export const savedViewFilterKeys = ['status', 'priority', 'taskType', 'tagIds', 'search', 'overdue'] as const

export const DEFAULT_LAYOUT = 'list'

const sortSchema = z.object({
  field: z.string().trim().min(1).max(60),
  direction: z.enum(['asc', 'desc']),
})

export const savedViewConfiguration = z.object({
  filters: z.record(z.string(), z.unknown()),
  sort: sortSchema.nullable(),
  layout: z.string().trim().min(1).max(30),
})

export type SavedViewConfiguration = z.infer<typeof savedViewConfiguration>

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

// Reads a stored configuration back: known keys kept, an unknown filter key dropped, a missing or malformed part
// replaced by its default. Pure: the same input gives the same answer, and it never throws.
export const readConfiguration = (raw: unknown): SavedViewConfiguration => {
  const source = isObject(raw) ? raw : {}
  const known = new Set<string>(savedViewFilterKeys)
  const filters: Record<string, unknown> = {}
  if (isObject(source.filters)) {
    for (const [key, value] of Object.entries(source.filters)) if (known.has(key)) filters[key] = value
  }
  const sort = sortSchema.safeParse(source.sort)
  const layout = z.string().trim().min(1).max(30).safeParse(source.layout)
  return {
    filters,
    sort: sort.success ? sort.data : null,
    layout: layout.success ? layout.data : DEFAULT_LAYOUT,
  }
}

// What a client may set. The owner is the session's user and the workspace is the scope's: the server adds both.
export const savedViewFieldRules = {
  name: z.string().trim().min(1).max(60),
  collection: recordTypeSchema,
  // A write names only keys the read keeps, so what is saved is what comes back.
  configuration: savedViewConfiguration.extend({
    filters: z
      .record(z.string(), z.unknown())
      .refine(
        (filters) => Object.keys(filters).every((key) => (savedViewFilterKeys as readonly string[]).includes(key)),
        { message: 'Unknown filter' },
      ),
  }),
}

export const createSavedViewInput = z
  .object({
    name: savedViewFieldRules.name,
    collection: savedViewFieldRules.collection,
    configuration: savedViewFieldRules.configuration,
  })
  .strict()

// Renaming is the only change a view takes (AC-65).
export const renameSavedViewInput = z.object({ name: savedViewFieldRules.name }).strict()

export const listSavedViewsQuery = z.object({ collection: savedViewFieldRules.collection })

export const savedViewParams = z.object({ id: z.coerce.number().int().positive() })

export type CreateSavedViewInput = z.infer<typeof createSavedViewInput>
export type RenameSavedViewInput = z.infer<typeof renameSavedViewInput>
export type ListSavedViewsQuery = z.infer<typeof listSavedViewsQuery>
export type SavedViewParams = z.infer<typeof savedViewParams>
