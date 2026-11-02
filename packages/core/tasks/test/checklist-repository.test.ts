import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { taskChecklistItems } from '@tc96/database/schemas'
import { createTestDb, seedWorkspaces, type WorkspaceFixture } from '@tc96/database/testing'
import { sql } from 'drizzle-orm'
import {
  addChecklistItem,
  checklistItemBody,
  createTask,
  createTaskBody,
  listChecklist,
  MAX_CHECKLIST_ITEMS,
  removeChecklistItem,
  updateChecklistItem,
} from '../src'

// The checklist repository on PGlite: the creator and the assignee write, a bystander who reads the task only reads.

let db: Awaited<ReturnType<typeof createTestDb>>
let a: WorkspaceFixture
let b: WorkspaceFixture
let taskId: number
beforeAll(async () => {
  db = await createTestDb()
})
beforeEach(async () => {
  await db.execute(sql`truncate table users, organizations restart identity cascade`)
  ;({ a, b } = await seedWorkspaces(db))
  taskId = (await made(creator(), { assigneeUserId: a.adminId })).id
})
afterAll(() => db.$client.close())

const scope = (w: WorkspaceFixture, userId: number) => ({ organizationId: w.organizationId, userId })
const creator = () => scope(a, a.ownerId)
const assignee = () => scope(a, a.adminId)
const bystander = () => scope(a, a.memberId)
const made = async (who: ReturnType<typeof scope>, input: Record<string, unknown> = {}) => {
  const result = await createTask(db, who, createTaskBody.parse({ title: 'Tarefa', ...input }))
  if (typeof result === 'string') throw new Error(`setup: ${result}`)
  return result
}
const add = async (title: string, who = assignee(), id = taskId) => {
  const item = await addChecklistItem(db, who, id, checklistItemBody.parse({ title }))
  if (typeof item === 'string') throw new Error(`setup: ${item}`)
  return item
}
const titles = async () => {
  const items = await listChecklist(db, creator(), taskId)
  return typeof items === 'string' ? items : items.map((item) => item.title)
}

describe('checklist repository', () => {
  test('C48: the assignee adds three items, listed in the order added', async () => {
    const first = await add('Imprimir')
    await add('Ligar')
    await add('Assinar')
    expect(first).toMatchObject({ taskId, title: 'Imprimir', position: 0, completedAt: null })
    expect(Object.keys(first)).not.toContain('organizationId')
    expect(await titles()).toEqual(['Imprimir', 'Ligar', 'Assinar'])
    expect(await listChecklist(db, bystander(), taskId)).toHaveLength(3)
  })

  test('C48: an empty or blank title is refused by the contract', () => {
    expect(checklistItemBody.safeParse({ title: '' }).success).toBe(false)
    expect(checklistItemBody.safeParse({ title: '   ' }).success).toBe(false)
  })

  test('C48: check twice stays checked with the first instant, uncheck clears it', async () => {
    const { id } = await add('Imprimir')
    const ref = { taskId, itemId: id }
    const first = await updateChecklistItem(db, assignee(), ref, { completed: true })
    if (typeof first === 'string') throw new Error(first)
    expect(first.completedAt).toBeInstanceOf(Date)
    await Bun.sleep(5)
    const again = await updateChecklistItem(db, creator(), ref, { completed: true, title: 'Imprimir duas vias' })
    expect(again).toMatchObject({ title: 'Imprimir duas vias', completedAt: first.completedAt })
    expect(await updateChecklistItem(db, assignee(), ref, { completed: false })).toMatchObject({ completedAt: null })
  })

  test('C48: remove deletes the item, and removing again is not-found', async () => {
    const { id } = await add('Imprimir')
    const ref = { taskId, itemId: id }
    expect(await removeChecklistItem(db, creator(), ref)).toBe(true)
    expect(await titles()).toEqual([])
    expect(await removeChecklistItem(db, creator(), ref)).toBe('not-found')
  })

  test('C48: a member who only reads the task is forbidden to add, check and remove', async () => {
    const { id } = await add('Imprimir')
    const ref = { taskId, itemId: id }
    expect(await addChecklistItem(db, bystander(), taskId, { title: 'Nope' })).toBe('forbidden')
    expect(await updateChecklistItem(db, bystander(), ref, { completed: true })).toBe('forbidden')
    expect(await removeChecklistItem(db, bystander(), ref)).toBe('forbidden')
    expect(await titles()).toEqual(['Imprimir'])
  })

  test('a restricted task is not-found to a member who cannot read it', async () => {
    const restricted = await made(creator(), { visibility: 'restricted' })
    expect(await listChecklist(db, bystander(), restricted.id)).toBe('not-found')
    expect(await addChecklistItem(db, bystander(), restricted.id, { title: 'Nope' })).toBe('not-found')
  })

  test('an item past the limit is checklist-full', async () => {
    await db.insert(taskChecklistItems).values(
      Array.from({ length: MAX_CHECKLIST_ITEMS }, (_, position) => ({
        organizationId: a.organizationId,
        taskId,
        title: 'Item',
        position,
      })),
    )
    expect(await addChecklistItem(db, creator(), taskId, { title: 'Mais um' })).toBe('checklist-full')
  })

  test('C49: an item of another task, or of another workspace, is not-found', async () => {
    const { id } = await add('Imprimir')
    const other = await made(creator())
    const foreign = await made(scope(b, b.ownerId))
    const foreignItem = await add('De B', scope(b, b.ownerId), foreign.id)

    const crossTask = { taskId: other.id, itemId: id }
    expect(await updateChecklistItem(db, creator(), crossTask, { title: 'Movido' })).toBe('not-found')
    expect(await removeChecklistItem(db, creator(), crossTask)).toBe('not-found')

    const crossWorkspace = { taskId, itemId: foreignItem.id }
    expect(await updateChecklistItem(db, creator(), crossWorkspace, { completed: true })).toBe('not-found')
    expect(await removeChecklistItem(db, creator(), crossWorkspace)).toBe('not-found')
    expect(await listChecklist(db, creator(), foreign.id)).toBe('not-found')
    expect(await addChecklistItem(db, creator(), foreign.id, { title: 'Invasão' })).toBe('not-found')
    expect(await titles()).toEqual(['Imprimir'])
    expect(await listChecklist(db, scope(b, b.ownerId), foreign.id)).toHaveLength(1)
  })
})
