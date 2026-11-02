import { SAVED_VIEW_COLLECTIONS } from '@tc96/records/contract/query'
import { z } from 'zod'

// The table-free surface of the saved-views package: what the admin's browser bundle imports. The write rules live
// here once (ADR-0006); `saved-view.ts` builds the table-bound door schemas from the same objects. This file imports
// only zod.

// A collection is a record type, named by the registry and never written here (ADR-0002 §3, I04): the registry's
// list of the types a view may be saved on (task, agenda entry, note).
export const savedViewCollection = z.enum(SAVED_VIEW_COLLECTIONS)

// The filter keys a configuration may carry, across collections; a key outside the list is dropped on read.
export const savedViewFilterKeys = ['status', 'priority', 'taskType', 'tagIds', 'search', 'overdue'] as const

// The vocabularies the filters take. A cross-cutting package imports no domain package, so these are copies of the
// tasks lists; I47 pins each to its pgEnum.
export const savedViewStatuses = ['pending', 'in_progress', 'completed', 'canceled'] as const
export const savedViewPriorities = ['low', 'medium', 'high', 'urgent'] as const
export const savedViewTaskTypes = ['call', 'email', 'meeting', 'follow_up', 'internal_activity', 'other'] as const

export const MAX_FILTER_TAGS = 20
export const MAX_SEARCH_LENGTH = 200

// One schema per filter key: a value outside it is refused on write and dropped on read, so no operator object, id
// list of any size or long string is stored.
const filterRules = {
  status: z.enum(savedViewStatuses),
  priority: z.enum(savedViewPriorities),
  taskType: z.enum(savedViewTaskTypes),
  tagIds: z.array(z.number().int().positive()).max(MAX_FILTER_TAGS),
  search: z.string().trim().max(MAX_SEARCH_LENGTH),
  overdue: z.boolean(),
} satisfies Record<(typeof savedViewFilterKeys)[number], z.ZodType>

const filtersSchema = z.object(filterRules).partial()

export const DEFAULT_LAYOUT = 'list'

const sortSchema = z.object({
  field: z.string().trim().min(1).max(60),
  direction: z.enum(['asc', 'desc']),
})

export const savedViewConfiguration = z.object({
  filters: filtersSchema,
  sort: sortSchema.nullable(),
  layout: z.string().trim().min(1).max(30),
})

export type SavedViewConfiguration = z.infer<typeof savedViewConfiguration>

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

// Reads a stored configuration back: known keys kept when their value passes the key's schema, an unknown key or a
// bad value dropped, a missing or malformed part replaced by its default. Pure: the same input gives the same answer,
// and it never throws.
export const readConfiguration = (raw: unknown): SavedViewConfiguration => {
  const source = isObject(raw) ? raw : {}
  const filters: Record<string, unknown> = {}
  if (isObject(source.filters)) {
    for (const key of savedViewFilterKeys) {
      if (!Object.hasOwn(source.filters, key)) continue
      const parsed = filterRules[key].safeParse(source.filters[key])
      if (parsed.success) filters[key] = parsed.data
    }
  }
  const sort = sortSchema.safeParse(source.sort)
  const layout = z.string().trim().min(1).max(30).safeParse(source.layout)
  return {
    filters: filters as SavedViewConfiguration['filters'],
    sort: sort.success ? sort.data : null,
    layout: layout.success ? layout.data : DEFAULT_LAYOUT,
  }
}

// What a client may set. The owner is the session's user and the workspace is the scope's: the server adds both.
export const savedViewFieldRules = {
  name: z.string().trim().min(1).max(60),
  collection: savedViewCollection,
  // A write names only keys the read keeps, with values the read keeps, so what is saved is what comes back.
  configuration: savedViewConfiguration.extend({ filters: filtersSchema.strict() }),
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
