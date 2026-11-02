import type { Database } from '@tc96/database'
import { recordTags, records, tags } from '@tc96/database/schemas'
import type { RecordAdapter, RecordRef, Scope } from '@tc96/records'
import { TAGGABLE_RECORD_TYPES } from '@tc96/records/contract/query'
import { isSqlState } from '@tc96/shared'
import { and, asc, eq, inArray, isNotNull, isNull, notInArray } from 'drizzle-orm'
import type { TagResponse } from './contract'
import { type CreateTagInput, MAX_TAGS_PER_RECORD, normalizeTagName, type UpdateTagInput } from './contract/query'

// The workspace's tag catalog and the tags of a record. Every statement carries the scope's `organizationId`
// (ADR-0001 §3); another workspace's row is `'not-found'`, a known failure is a value, never a throw.
// A removed tag is archived, never deleted (ADR-0002 rule 6), and its applications go with it, so a tag that
// takes its name again starts with no record.

const publicColumns = { id: tags.id, name: tags.name, color: tags.color }
const inCatalog = (scope: Scope) => and(eq(tags.organizationId, scope.organizationId), isNull(tags.archivedAt))

export async function listTags(db: Database, scope: Scope): Promise<TagResponse[]> {
  return db.select(publicColumns).from(tags).where(inCatalog(scope)).orderBy(asc(tags.normalizedName), asc(tags.id))
}

// The unique key (workspace, normalized name) decides, so two concurrent creates leave one row (AC-40). An archived
// tag of that name is taken back by the same statement; a live one makes the update's `where` fail, with no row.
export async function createTag(db: Database, scope: Scope, body: CreateTagInput): Promise<TagResponse | 'duplicate'> {
  const [row] = await db
    .insert(tags)
    .values({
      organizationId: scope.organizationId,
      name: body.name,
      normalizedName: normalizeTagName(body.name),
      color: body.color,
    })
    .onConflictDoUpdate({
      target: [tags.organizationId, tags.normalizedName],
      set: { name: body.name, color: body.color, archivedAt: null },
      setWhere: isNotNull(tags.archivedAt),
    })
    .returning(publicColumns)
  return row ?? 'duplicate'
}

export async function updateTag(
  db: Database,
  scope: Scope,
  id: number,
  body: UpdateTagInput,
): Promise<TagResponse | 'not-found' | 'duplicate'> {
  const set = {
    ...(body.name === undefined ? {} : { name: body.name, normalizedName: normalizeTagName(body.name) }),
    ...(body.color === undefined ? {} : { color: body.color }),
  }
  const target = and(eq(tags.id, id), inCatalog(scope))
  try {
    // `set()` with nothing throws `No values to set`: an empty body is a read.
    if (Object.keys(set).length === 0) {
      const [current] = await db.select(publicColumns).from(tags).where(target)
      return current ?? 'not-found'
    }
    const [row] = await db.update(tags).set(set).where(target).returning(publicColumns)
    return row ?? 'not-found'
  } catch (error) {
    if (isSqlState(error, '23505')) return 'duplicate'
    throw error
  }
}

// Archives the tag and drops its applications in one transaction.
export async function removeTag(db: Database, scope: Scope, id: number): Promise<true | 'not-found'> {
  return db.transaction(async (tx) => {
    const archived = await tx
      .update(tags)
      .set({ archivedAt: new Date() })
      .where(and(eq(tags.id, id), inCatalog(scope)))
      .returning({ id: tags.id })
    if (archived.length === 0) return 'not-found'
    await tx
      .delete(recordTags)
      .where(and(eq(recordTags.organizationId, scope.organizationId), eq(recordTags.tagId, id)))
    return true
  })
}

// Replaces the tags of a task or an agenda entry the user may read with exactly `tagIds`. `readable` is the record
// type's adapter method (`RecordAdapter['readable']`): a record the user cannot read is `'not-found'`, like one of
// another workspace or of a type that is not tagged (AC-41). The tags are read `for share`, so a concurrent removal
// waits for the write, and none is archived under it.
export async function setRecordTags(
  db: Database,
  scope: Scope,
  ref: RecordRef,
  tagIds: number[],
  options: { readable: RecordAdapter['readable'] },
): Promise<TagResponse[] | 'not-found' | 'unknown-tag' | 'too-many-tags'> {
  const wanted = [...new Set(tagIds)]
  try {
    return await db.transaction(async (tx) => {
      const [record] = await tx
        .select({ id: records.id })
        .from(records)
        .where(
          and(
            eq(records.id, ref.id),
            eq(records.type, ref.type),
            inArray(records.type, [...TAGGABLE_RECORD_TYPES]),
            eq(records.organizationId, scope.organizationId),
          ),
        )
        .for('share', { of: records })
      if (!record || !(await options.readable(tx, scope, [ref.id])).has(ref.id)) return 'not-found'
      if (wanted.length > MAX_TAGS_PER_RECORD) return 'too-many-tags'

      const found =
        wanted.length === 0
          ? []
          : await tx
              .select(publicColumns)
              .from(tags)
              .where(and(inCatalog(scope), inArray(tags.id, wanted)))
              .orderBy(asc(tags.normalizedName), asc(tags.id))
              .for('share')
      if (found.length !== wanted.length) return 'unknown-tag'

      const mine = and(eq(recordTags.organizationId, scope.organizationId), eq(recordTags.recordId, ref.id))
      await tx.delete(recordTags).where(wanted.length === 0 ? mine : and(mine, notInArray(recordTags.tagId, wanted)))
      if (wanted.length > 0) {
        await tx
          .insert(recordTags)
          .values(wanted.map((tagId) => ({ organizationId: scope.organizationId, recordId: ref.id, tagId })))
          .onConflictDoNothing()
      }
      return found
    })
  } catch (error) {
    // The record was deleted between the check and the insert.
    if (isSqlState(error, '23503')) return 'not-found'
    throw error
  }
}

// The tags of a batch of records, by record id, one statement; a record with none has an empty list. Archived tags
// are not shown. Filtering the records the user may read is the caller's, with the adapter's `readable`.
export async function tagsOf(db: Database, scope: Scope, refs: RecordRef[]): Promise<Map<number, TagResponse[]>> {
  const ids = [...new Set(refs.map((ref) => ref.id))]
  const result = new Map<number, TagResponse[]>(ids.map((id) => [id, []]))
  if (ids.length === 0) return result
  const rows = await db
    .select({ recordId: recordTags.recordId, ...publicColumns })
    .from(recordTags)
    .innerJoin(tags, and(eq(tags.id, recordTags.tagId), eq(tags.organizationId, recordTags.organizationId)))
    .where(
      and(
        eq(recordTags.organizationId, scope.organizationId),
        inArray(recordTags.recordId, ids),
        isNull(tags.archivedAt),
      ),
    )
    .orderBy(asc(tags.normalizedName), asc(tags.id))
  for (const { recordId, ...tag } of rows) result.get(recordId)?.push(tag)
  return result
}
