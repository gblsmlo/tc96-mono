import type { Database } from '@tc96/database'
import { recordLinks, records } from '@tc96/database/schemas'
import { LINKABLE_TYPES, type RecordRef } from '@tc96/records/contract/query'
import type { RecordAdapter, Scope } from '@tc96/records/contract'
import { and, desc, eq, inArray, or } from 'drizzle-orm'
import type { CreateRecordLinkBody, RecordLinkResponse } from './contract'

// Record links (AC-42, AC-64). A link joins two tasks or agenda entries of the workspace and shows from both ends,
// to whoever reads both. What a member reads is the record adapters' answer (`readable`), passed in by the caller
// since this package knows no table of a record: one adapter per linkable type (ADR-0002 §5), each called only with
// ids of its own type. Every statement carries the scope's workspace (ADR-0001 §3), and a known failure is a string
// value, never a throw.

type LinkableType = (typeof LINKABLE_TYPES)[number]
export type Readable = Record<LinkableType, RecordAdapter['readable']>
// The titles of the refs it is given, by record id; the caller groups them by type, one adapter call per type.
export type Titles = (refs: RecordRef[]) => Promise<Map<number, string>>

const linkable = (type: string): type is LinkableType => (LINKABLE_TYPES as readonly string[]).includes(type)

// Which of `refs` the caller may read: the ids are grouped by their type and each adapter answers for its own group
// only. A ref of a type with no adapter is not readable.
async function readableAmong(db: Database, scope: Scope, readable: Readable, refs: RecordRef[]): Promise<Set<number>> {
  const visible = new Set<number>()
  await Promise.all(
    LINKABLE_TYPES.map(async (type) => {
      const ids = [...new Set(refs.filter((ref) => ref.type === type).map((ref) => ref.id))]
      if (ids.length === 0) return
      for (const id of await readable[type](db, scope, ids)) if (ids.includes(id)) visible.add(id)
    }),
  )
  return visible
}

// The records of the workspace among `refs` whose type matches what the caller named and may be linked. One
// statement; an id of another workspace or a wrong type is simply missing.
async function resolve(db: Database, scope: Scope, refs: RecordRef[]): Promise<Map<number, RecordRef['type']> | null> {
  const ids = refs.map((ref) => ref.id)
  const rows = await db
    .select({ id: records.id, type: records.type })
    .from(records)
    .where(and(inArray(records.id, ids), eq(records.organizationId, scope.organizationId)))
  const found = new Map(rows.map((row) => [row.id, row.type]))
  const ok = refs.every((ref) => found.get(ref.id) === ref.type && linkable(ref.type))
  return ok ? found : null
}

export async function createRecordLink(
  db: Database,
  scope: Scope,
  body: CreateRecordLinkBody,
  { readable, titles }: { readable: Readable; titles?: Titles },
): Promise<RecordLinkResponse | 'not-found' | 'self-link' | 'duplicate'> {
  const { from, to } = body
  if (from.id === to.id) return 'self-link'
  if (!(await resolve(db, scope, [from, to]))) return 'not-found'
  const visible = await readableAmong(db, scope, readable, [from, to])
  if (!visible.has(from.id) || !visible.has(to.id)) return 'not-found'

  // One row per unordered pair is the database's rule (a unique index on least/greatest), so the same pair, in either
  // order, collides here and the insert answers nothing (DRZ-QUERY-06).
  const [row] = await db
    .insert(recordLinks)
    .values({ organizationId: scope.organizationId, fromRecordId: from.id, toRecordId: to.id })
    .onConflictDoNothing()
    .returning({ id: recordLinks.id })
  if (!row) return 'duplicate'
  const title = (await titles?.([to]))?.get(to.id) ?? ''
  return { id: row.id, other: { type: to.type, id: to.id, title } }
}

// The links of one record, as seen from it: the record at the other end, with its title. A link whose other end the
// caller cannot read is left out. A record that is not the workspace's, or that the caller cannot read, is
// `'not-found'` (AC-13).
export async function listRecordLinks(
  db: Database,
  scope: Scope,
  ref: RecordRef,
  { readable, titles }: { readable: Readable; titles: Titles },
): Promise<RecordLinkResponse[] | 'not-found'> {
  const [self] = await db
    .select({ id: records.id })
    .from(records)
    .where(and(eq(records.id, ref.id), eq(records.type, ref.type), eq(records.organizationId, scope.organizationId)))
  if (!self || !linkable(ref.type) || !(await readableAmong(db, scope, readable, [ref])).has(ref.id)) {
    return 'not-found'
  }

  const links = await db
    .select({ id: recordLinks.id, from: recordLinks.fromRecordId, to: recordLinks.toRecordId })
    .from(recordLinks)
    .where(
      and(
        eq(recordLinks.organizationId, scope.organizationId),
        or(eq(recordLinks.fromRecordId, ref.id), eq(recordLinks.toRecordId, ref.id)),
      ),
    )
    .orderBy(desc(recordLinks.id))
  if (links.length === 0) return []

  const others = links.map((link) => ({ id: link.id, otherId: link.from === ref.id ? link.to : link.from }))
  const otherIds = others.map((link) => link.otherId)
  const types = await db
    .select({ id: records.id, type: records.type })
    .from(records)
    .where(and(inArray(records.id, otherIds), eq(records.organizationId, scope.organizationId)))
  const typeOf = new Map(types.map((row) => [row.id, row.type]))
  const readableRefs = types.map((row) => ({ type: row.type, id: row.id }))
  const visible = await readableAmong(db, scope, readable, readableRefs)
  // Titles are asked only for the ends the caller may read.
  const names = await titles(readableRefs.filter((ref) => visible.has(ref.id)))
  const result: RecordLinkResponse[] = []
  for (const { id, otherId } of others) {
    const type = typeOf.get(otherId)
    const title = names.get(otherId)
    if (type && title !== undefined && visible.has(otherId)) result.push({ id, other: { type, id: otherId, title } })
  }
  return result
}

// Removing needs read access to both ends (AC-64); a link the caller cannot see whole is `'not-found'` and stays.
export async function removeRecordLink(
  db: Database,
  scope: Scope,
  id: number,
  { readable }: { readable: Readable },
): Promise<true | 'not-found'> {
  const where = and(eq(recordLinks.id, id), eq(recordLinks.organizationId, scope.organizationId))
  const [link] = await db
    .select({ from: recordLinks.fromRecordId, to: recordLinks.toRecordId })
    .from(recordLinks)
    .where(where)
  if (!link) return 'not-found'
  const ends = await db
    .select({ id: records.id, type: records.type })
    .from(records)
    .where(and(inArray(records.id, [link.from, link.to]), eq(records.organizationId, scope.organizationId)))
  const visible = await readableAmong(db, scope, readable, ends)
  if (!visible.has(link.from) || !visible.has(link.to)) return 'not-found'
  const deleted = await db.delete(recordLinks).where(where).returning({ id: recordLinks.id })
  return deleted.length > 0 ? true : 'not-found'
}
