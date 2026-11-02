import { beforeAll, describe, expect, test } from 'bun:test'
import { recordTags, records, tags } from '@tc96/database/schemas'
import { createTestDb, seedWorkspaces } from '@tc96/database/testing'
import { SEED_TAGS, seedTags } from '@tc96/database/seeds'
import type { RecordType } from '@tc96/records'
import { isSqlState } from '@tc96/shared'
import { and, eq } from 'drizzle-orm'
import { createTag, listTags, removeTag, setRecordTags, tagsOf, updateTag } from '../src'
import { createTagBody } from '../src/contract'
import { MAX_TAGS_PER_RECORD, normalizeTagName } from '../src/contract/query'

// The catalog and the applications on an in-memory PostgreSQL: uniqueness and cascades are the database's.

type Db = Awaited<ReturnType<typeof createTestDb>>
type Workspace = Awaited<ReturnType<typeof seedWorkspaces>>['a']
let db: Db
let a: Workspace
let b: Workspace

beforeAll(async () => {
  db = await createTestDb()
  ;({ a, b } = await seedWorkspaces(db))
})

const scopeOf = (workspace: Workspace) => ({ organizationId: workspace.organizationId, userId: workspace.ownerId })
const scopeA = () => scopeOf(a)
const scopeB = () => scopeOf(b)
const everyone = async (_db: unknown, _scope: unknown, ids: number[]) => new Set(ids)
const nobody = async () => new Set<number>()

async function record(workspace: Workspace, type: RecordType = 'task') {
  const [row] = await db
    .insert(records)
    .values({ type, organizationId: workspace.organizationId })
    .returning({ id: records.id })
  return { type, id: (row as { id: number }).id }
}

async function tag(workspace: Workspace, name: string, color: 'gray' | 'red' = 'gray') {
  const made = await createTag(db, scopeOf(workspace), { name, color })
  if (made === 'duplicate') throw new Error(`setup: ${name} already exists`)
  return made
}

describe('createTag (AC-40)', () => {
  test('C66: with Urgent present, " urgent " is a duplicate and leaves one row', async () => {
    await tag(a, 'Urgent')
    expect(await createTag(db, scopeA(), { name: 'urgent', color: 'red' })).toBe('duplicate')
    expect(await createTag(db, scopeA(), { name: 'URGENT', color: 'red' })).toBe('duplicate')
    const rows = await db.select().from(tags).where(eq(tags.normalizedName, 'urgent'))
    expect(rows.filter((row) => row.organizationId === a.organizationId)).toHaveLength(1)
  })

  test('C66: two concurrent creates of Novo leave one row', async () => {
    const results = await Promise.all([
      createTag(db, scopeA(), { name: 'Novo', color: 'gray' }),
      createTag(db, scopeA(), { name: ' novo ', color: 'gray' }),
    ])
    expect(results.filter((result) => result === 'duplicate')).toHaveLength(1)
    const rows = await db
      .select()
      .from(tags)
      .where(and(eq(tags.organizationId, a.organizationId), eq(tags.normalizedName, 'novo')))
    expect(rows).toHaveLength(1)
  })

  test('answers the public fields only, and the same name in another workspace is free', async () => {
    const made = await createTag(db, scopeB(), { name: 'Urgent', color: 'red' })
    expect(made).toEqual({ id: expect.any(Number), name: 'Urgent', color: 'red' })
  })

  test('a removed tag gives its name back, with none of its old applications', async () => {
    const old = await tag(a, 'Reciclada')
    const task = await record(a)
    await setRecordTags(db, scopeA(), task, [old.id], { readable: everyone })
    expect(await removeTag(db, scopeA(), old.id)).toBe(true)
    const again = await createTag(db, scopeA(), { name: 'reciclada', color: 'blue' })
    expect(again).toEqual({ id: old.id, name: 'reciclada', color: 'blue' })
    expect((await tagsOf(db, scopeA(), [task])).get(task.id)).toEqual([])
  })
})

describe('updateTag (AC-40)', () => {
  test('C66: renaming Baixa to "URGENT" is a duplicate, and the tag keeps its name', async () => {
    const baixa = await tag(a, 'Baixa')
    expect(await updateTag(db, scopeA(), baixa.id, { name: 'URGENT' })).toBe('duplicate')
    expect((await listTags(db, scopeA())).find((row) => row.id === baixa.id)?.name).toBe('Baixa')
  })

  test('renames, recolors, and may change only the case of its own name', async () => {
    const made = await tag(a, 'Media')
    expect(await updateTag(db, scopeA(), made.id, { name: 'MEDIA', color: 'red' })).toEqual({
      id: made.id,
      name: 'MEDIA',
      color: 'red',
    })
  })

  test('an empty body reads the tag', async () => {
    const made = await tag(a, 'Vazia')
    expect(await updateTag(db, scopeA(), made.id, {})).toEqual(made)
    expect(await updateTag(db, scopeA(), 999_999, {})).toBe('not-found')
  })
})

describe('the catalog is the workspace', () => {
  test('C67: a rename shows in listTags for another member, and a removed tag is absent', async () => {
    const made = await tag(a, 'Antes')
    const asOtherMember = { organizationId: a.organizationId, userId: a.memberId }
    await updateTag(db, scopeA(), made.id, { name: 'Depois' })
    expect((await listTags(db, asOtherMember)).map((row) => row.name)).toContain('Depois')
    expect((await listTags(db, asOtherMember)).map((row) => row.name)).not.toContain('Antes')
    expect(await removeTag(db, scopeA(), made.id)).toBe(true)
    expect((await listTags(db, asOtherMember)).map((row) => row.id)).not.toContain(made.id)
    expect(await removeTag(db, scopeA(), made.id)).toBe('not-found')
  })

  test('C69: A scope cannot update or remove B tag', async () => {
    const theirs = await tag(b, 'Sigilo')
    expect(await updateTag(db, scopeA(), theirs.id, { name: 'Roubada' })).toBe('not-found')
    expect(await removeTag(db, scopeA(), theirs.id)).toBe('not-found')
    expect((await listTags(db, scopeB())).map((row) => row.name)).toContain('Sigilo')
    expect((await listTags(db, scopeA())).map((row) => row.name)).not.toContain('Sigilo')
  })
})

describe('setRecordTags and tagsOf (AC-41)', () => {
  test('C68: two tags on a task are read back by tagsOf, and replaced as a set', async () => {
    const task = await record(a)
    const other = await record(a, 'agenda_entry')
    const one = await tag(a, 'A-um')
    const two = await tag(a, 'B-dois')
    const three = await tag(a, 'C-tres')
    const set = await setRecordTags(db, scopeA(), task, [two.id, one.id], { readable: everyone })
    expect(set).toEqual([one, two])
    expect((await tagsOf(db, scopeA(), [task, other])).get(task.id)).toEqual([one, two])
    expect((await tagsOf(db, scopeA(), [task, other])).get(other.id)).toEqual([])
    await setRecordTags(db, scopeA(), task, [three.id, one.id, one.id], { readable: everyone })
    expect((await tagsOf(db, scopeA(), [task])).get(task.id)).toEqual([one, three])
    expect(await setRecordTags(db, scopeA(), task, [], { readable: everyone })).toEqual([])
    expect((await tagsOf(db, scopeA(), [task])).get(task.id)).toEqual([])
  })

  test('C68: 21 tags is too many, and the record keeps its tags', async () => {
    const task = await record(a)
    const keep = await tag(a, 'Mantida')
    await setRecordTags(db, scopeA(), task, [keep.id], { readable: everyone })
    const ids = Array.from({ length: MAX_TAGS_PER_RECORD + 1 }, (_, index) => index + 1)
    expect(await setRecordTags(db, scopeA(), task, ids, { readable: everyone })).toBe('too-many-tags')
    expect((await tagsOf(db, scopeA(), [task])).get(task.id)).toEqual([keep])
  })

  test("C68: B's tag id is unknown, as is a removed one, and nothing is written", async () => {
    const task = await record(a)
    const mine = await tag(a, 'Minha')
    const theirs = await tag(b, 'Deles')
    const gone = await tag(a, 'Sumida')
    await removeTag(db, scopeA(), gone.id)
    expect(await setRecordTags(db, scopeA(), task, [mine.id, theirs.id], { readable: everyone })).toBe('unknown-tag')
    expect(await setRecordTags(db, scopeA(), task, [gone.id], { readable: everyone })).toBe('unknown-tag')
    expect((await tagsOf(db, scopeA(), [task])).get(task.id)).toEqual([])
  })

  test('a note, a document, B record, a missing one and an unreadable one are not found', async () => {
    const mine = await tag(a, 'Alvo')
    const note = await record(a, 'note')
    const document = await record(a, 'document')
    const theirs = await record(b)
    const unreadable = await record(a)
    const options = { readable: everyone }
    expect(await setRecordTags(db, scopeA(), note, [mine.id], options)).toBe('not-found')
    expect(await setRecordTags(db, scopeA(), document, [mine.id], options)).toBe('not-found')
    expect(await setRecordTags(db, scopeA(), theirs, [mine.id], options)).toBe('not-found')
    expect(await setRecordTags(db, scopeA(), { type: 'task', id: 999_999 }, [mine.id], options)).toBe('not-found')
    expect(await setRecordTags(db, scopeA(), { ...unreadable }, [mine.id], { readable: nobody })).toBe('not-found')
    expect(await setRecordTags(db, scopeA(), { type: 'agenda_entry', id: unreadable.id }, [], options)).toBe(
      'not-found',
    )
  })

  test('tagsOf with no refs is empty, and never shows B applications', async () => {
    expect((await tagsOf(db, scopeA(), [])).size).toBe(0)
    const theirTask = await record(b)
    const theirs = await tag(b, 'So-deles')
    await setRecordTags(db, scopeB(), theirTask, [theirs.id], { readable: everyone })
    expect((await tagsOf(db, scopeA(), [theirTask])).get(theirTask.id)).toEqual([])
  })
})

describe('the tables hold the workspace key (I15, I16)', () => {
  test('I15: an application for a nonexistent record, or for B record under A key, is refused with 23503', async () => {
    const mine = await tag(a, 'Chave')
    const theirs = await record(b)
    const insert = (recordId: number) =>
      db.insert(recordTags).values({ organizationId: a.organizationId, recordId, tagId: mine.id })
    const missing = await insert(999_999).catch((error: unknown) => error)
    const crossed = await insert(theirs.id).catch((error: unknown) => error)
    expect(isSqlState(missing, '23503')).toBe(true)
    expect(isSqlState(crossed, '23503')).toBe(true)
  })

  test('I16: deleting the records row leaves none of its applications', async () => {
    const task = await record(a)
    const one = await tag(a, 'Cascata-um')
    const two = await tag(a, 'Cascata-dois')
    await setRecordTags(db, scopeA(), task, [one.id, two.id], { readable: everyone })
    await db.delete(records).where(eq(records.id, task.id))
    expect(await db.select().from(recordTags).where(eq(recordTags.recordId, task.id))).toHaveLength(0)
  })
})

describe('the tags seed (C70)', () => {
  test('passes the contract, and its normalized names are the contract normalizer', async () => {
    const seeded = await createTestDb()
    const { a: workspace } = await seedWorkspaces(seeded)
    const ids = await seedTags(seeded, workspace.organizationId)
    expect(ids).toHaveLength(SEED_TAGS.length)
    const rows = await seeded.select().from(tags).where(eq(tags.organizationId, workspace.organizationId))
    expect(rows).toHaveLength(SEED_TAGS.length)
    for (const row of rows) {
      expect(createTagBody.safeParse({ name: row.name, color: row.color }).success).toBe(true)
      expect(row.normalizedName).toBe(normalizeTagName(row.name))
    }
  })

  test('applies the catalog to the taggable records the workspace has', async () => {
    const seeded = await createTestDb()
    const { a: workspace } = await seedWorkspaces(seeded)
    const inserted = await seeded
      .insert(records)
      .values([
        { type: 'task', organizationId: workspace.organizationId },
        { type: 'agenda_entry', organizationId: workspace.organizationId },
        { type: 'note', organizationId: workspace.organizationId },
      ])
      .returning({ id: records.id, type: records.type })
    await seedTags(seeded, workspace.organizationId)
    const applied = await seeded.select().from(recordTags)
    expect(applied.map((row) => row.recordId).sort((x, y) => x - y)).toEqual(
      inserted
        .filter((row) => row.type !== 'note')
        .map((row) => row.id)
        .sort((x, y) => x - y),
    )
  })
})
