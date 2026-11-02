import { beforeAll, describe, expect, test } from 'bun:test'
import { createTestDb, seedWorkspaces } from '@tc96/database/testing'
import {
  createSavedView,
  createSavedViewBody,
  deleteSavedView,
  listSavedViews,
  renameSavedView,
  savedViewResponse,
} from '../src'

type Db = Awaited<ReturnType<typeof createTestDb>>
type Workspace = Awaited<ReturnType<typeof seedWorkspaces>>['a']
let db: Db
let a: Workspace
let b: Workspace

beforeAll(async () => {
  db = await createTestDb()
  ;({ a, b } = await seedWorkspaces(db))
})

const scopeA = (userId = a.ownerId) => ({ organizationId: a.organizationId, userId })
const scopeB = () => ({ organizationId: b.organizationId, userId: b.ownerId })

const configuration = {
  filters: { status: 'pending' as const },
  sort: { field: 'dueAt' as const, direction: 'asc' as const },
  layout: 'list',
}
const sortOf = { task: 'dueAt', agenda_entry: 'startsAt', note: 'updatedAt' } as const
const body = (name: string, collection: 'task' | 'agenda_entry' | 'note' = 'task') =>
  createSavedViewBody.parse({
    name,
    collection,
    configuration: { ...configuration, sort: { field: sortOf[collection], direction: 'asc' } },
  })

const created = async (scope: ReturnType<typeof scopeA>, name: string, collection?: 'task' | 'agenda_entry') => {
  const view = await createSavedView(db, scope, body(name, collection))
  if (typeof view === 'string') throw new Error(view)
  return view
}

describe('the saved views repository', () => {
  test('C72: a view lists for its owner under its collection only, and reads back equal', async () => {
    const view = await created(scopeA(), 'Open tasks')
    expect(view).toEqual({ id: view.id, name: 'Open tasks', collection: 'task', configuration })
    expect(savedViewResponse.safeParse(view).success).toBe(true)
    expect((await listSavedViews(db, scopeA(), 'task')).map((item) => item.id)).toContain(view.id)
    expect(await listSavedViews(db, scopeA(), 'agenda_entry')).toEqual([])
    expect(await listSavedViews(db, scopeA(a.memberId), 'task')).toEqual([])
    expect(await listSavedViews(db, scopeB(), 'task')).toEqual([])
  })

  test('C72: the same name again in the collection is a duplicate, and free in another collection or for another member', async () => {
    await created(scopeA(), 'Same')
    expect(await createSavedView(db, scopeA(), body('Same'))).toBe('duplicate')
    expect(typeof (await created(scopeA(), 'Same', 'agenda_entry'))).toBe('object')
    expect(typeof (await created(scopeA(a.memberId), 'Same'))).toBe('object')
  })

  test('C183: the owner renames a view, a taken name is a duplicate, and another member cannot touch it', async () => {
    const view = await created(scopeA(), 'Before')
    await created(scopeA(), 'Taken')
    const renamed = await renameSavedView(db, scopeA(), view.id, { name: 'After' })
    expect(renamed).toMatchObject({ id: view.id, name: 'After' })
    expect((await listSavedViews(db, scopeA(), 'task')).map((item) => item.name)).toContain('After')
    expect(await renameSavedView(db, scopeA(), view.id, { name: 'Taken' })).toBe('duplicate')

    expect(await renameSavedView(db, scopeA(a.memberId), view.id, { name: 'Hijacked' })).toBe('not-found')
    expect(await renameSavedView(db, scopeB(), view.id, { name: 'Hijacked' })).toBe('not-found')
    expect(await deleteSavedView(db, scopeA(a.memberId), view.id)).toBe('not-found')
    expect((await listSavedViews(db, scopeA(), 'task')).find((item) => item.id === view.id)?.name).toBe('After')
  })

  test('C183: the owner deletes a view, and it is no longer listed', async () => {
    const view = await created(scopeA(), 'Doomed')
    expect(await deleteSavedView(db, scopeA(), view.id)).toBe(true)
    expect((await listSavedViews(db, scopeA(), 'task')).map((item) => item.id)).not.toContain(view.id)
    expect(await deleteSavedView(db, scopeA(), view.id)).toBe('not-found')
  })

  test('a note view lists under note, ordered by name', async () => {
    await created(scopeA(a.adminId), 'b')
    await createSavedView(db, scopeA(a.adminId), body('z', 'note'))
    await createSavedView(db, scopeA(a.adminId), body('a', 'note'))
    expect((await listSavedViews(db, scopeA(a.adminId), 'note')).map((item) => item.name)).toEqual(['a', 'z'])
  })
})
