import type { Database } from '@tc96/database'
import type { RecordAdapter, Scope } from '@tc96/records'
import { type TagResponse, tagResponse, tagsOf } from '@tc96/tags'
import { z } from 'zod'

export const tagsField = { tags: z.array(tagResponse) }

/**
 * Adds `tags` to rows of one taggable type. Only ids the type's adapter says the caller reads are looked up, so a tag
 * of a record the caller cannot read never leaves the api (L2i review); any other row answers an empty list.
 */
export async function withTags<T extends { id: number }>(
  db: Database,
  scope: Scope,
  adapter: RecordAdapter,
  type: 'task' | 'agenda_entry',
  rows: T[],
): Promise<(T & { tags: TagResponse[] })[]> {
  const ids = rows.map((row) => row.id)
  const readable = ids.length === 0 ? new Set<number>() : await adapter.readable(db, scope, ids)
  const visible = rows.filter((row) => readable.has(row.id))
  const found = await tagsOf(
    db,
    scope,
    visible.map((row) => ({ type, id: row.id })),
  )
  return rows.map((row) => ({ ...row, tags: readable.has(row.id) ? (found.get(row.id) ?? []) : [] }))
}

/** One row of `withTags`. */
export async function withTagsOne<T extends { id: number }>(
  db: Database,
  scope: Scope,
  adapter: RecordAdapter,
  type: 'task' | 'agenda_entry',
  row: T,
): Promise<T & { tags: TagResponse[] }> {
  const [tagged] = await withTags(db, scope, adapter, type, [row])
  return tagged ?? { ...row, tags: [] }
}
