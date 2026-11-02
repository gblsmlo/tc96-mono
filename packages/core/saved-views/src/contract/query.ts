import { SAVED_VIEW_COLLECTIONS } from '@tc96/records/contract/query'
import { idParam, idSchema } from '@tc96/shared/contract/query'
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
  tagIds: z.array(idSchema).max(MAX_FILTER_TAGS),
  search: z.string().trim().max(MAX_SEARCH_LENGTH),
  overdue: z.boolean(),
} satisfies Record<(typeof savedViewFilterKeys)[number], z.ZodType>

const filtersSchema = z.object(filterRules).partial()

export const DEFAULT_LAYOUT = 'list'

// The fields each collection's list already sorts on: the tasks list (`dueAt`, `createdAt`, `title`), the agenda's
// start and the notes' last update. A copy, since a cross-cutting package imports no domain package. The field is a
// key into this table and never a column name, so no raw string reaches a query.
export const savedViewSortFields = {
  task: ['dueAt', 'createdAt', 'title'],
  agenda_entry: ['startsAt'],
  note: ['updatedAt'],
} as const satisfies Record<(typeof SAVED_VIEW_COLLECTIONS)[number], readonly string[]>

type SortField = (typeof savedViewSortFields)[keyof typeof savedViewSortFields][number]

const allSortFields = [...new Set(Object.values(savedViewSortFields).flat())] as unknown as [SortField, ...SortField[]]

// The stored shape: a field some collection sorts on. That it is this collection's own is `checkSortField` on write
// and `readConfiguration` on read.
const sortSchema = z.object({ field: z.enum(allSortFields), direction: z.enum(['asc', 'desc']) })

const sortFieldsOf = (collection: unknown): readonly string[] =>
  typeof collection === 'string' && Object.hasOwn(savedViewSortFields, collection)
    ? savedViewSortFields[collection as keyof typeof savedViewSortFields]
    : []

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
export const readConfiguration = (raw: unknown, collection: unknown): SavedViewConfiguration => {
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
    sort: sort.success && sortFieldsOf(collection).includes(sort.data.field) ? sort.data : null,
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

// The sort field must be one of the collection's own: another collection's field is refused too.
export const checkSortField = (
  value: { collection: string; configuration: { sort: { field: string } | null } },
  ctx: z.RefinementCtx,
): void => {
  const sort = value.configuration.sort
  if (sort && !sortFieldsOf(value.collection).includes(sort.field)) {
    ctx.addIssue({ code: 'custom', path: ['configuration', 'sort', 'field'], message: 'Invalid value' })
  }
}

export const createSavedViewInput = z
  .object({
    name: savedViewFieldRules.name,
    collection: savedViewFieldRules.collection,
    configuration: savedViewFieldRules.configuration,
  })
  .strict()
  .superRefine(checkSortField)

// Renaming is the only change a view takes (AC-65).
export const renameSavedViewInput = z.object({ name: savedViewFieldRules.name }).strict()

export const listSavedViewsQuery = z.object({ collection: savedViewFieldRules.collection })

export const savedViewParams = z.object({ id: idParam })

export type CreateSavedViewInput = z.infer<typeof createSavedViewInput>
export type RenameSavedViewInput = z.infer<typeof renameSavedViewInput>
export type ListSavedViewsQuery = z.infer<typeof listSavedViewsQuery>
export type SavedViewParams = z.infer<typeof savedViewParams>
