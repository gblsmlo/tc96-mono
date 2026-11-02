import { beforeAll, describe, expect, test } from 'bun:test'
import { listActivity, listActivityOfDeleted } from '@tc96/activity'
import { createTestDb, seedWorkspaces } from '@tc96/database/testing'
import {
  createNote,
  createNoteBody,
  deleteNote,
  getNote,
  listNotes,
  noteAdapter,
  noteResponse,
  updateNote,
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
const everyone = (ids: number[]) => Promise.resolve(new Set(ids))
const PAGE = { limit: 100, offset: 0 }

const richBody = [
  { type: 'h1', children: [{ text: 'Título' }] },
  {
    type: 'p',
    children: [{ text: 'um ' }, { text: 'negrito', bold: true }, { text: ' e ' }, { text: 'itálico', italic: true }],
  },
  { type: 'ul', children: [{ type: 'li', children: [{ type: 'lic', children: [{ text: 'item' }] }] }] },
]

const newNote = (scope = scopeA(), title = 'Nota') =>
  createNote(db, scope, createNoteBody.parse({ title, body: [{ type: 'p', children: [{ text: 'olá' }] }] }))

describe('the notes repository', () => {
  test('creating answers the note with the session user as author, and no workspace key', async () => {
    const note = await newNote(scopeA(a.memberId))
    expect(note).toMatchObject({ title: 'Nota', ownerUserId: a.memberId })
    expect(note).not.toHaveProperty('organizationId')
    expect(await getNote(db, scopeA(), note.id)).toEqual(note)
  })

  test('C52: a rich text body reads back deep-equal after an update', async () => {
    const note = await newNote()
    const patch = { body: createNoteBody.shape.body.parse(richBody) }
    const updated = await updateNote(db, scopeA(), note.id, patch)
    if (typeof updated === 'string') throw new Error(updated)
    expect(updated.body).toEqual(richBody)
    const read = await getNote(db, scopeA(), note.id)
    if (typeof read === 'string') throw new Error(read)
    expect(read.body).toEqual(richBody)
    expect(noteResponse.parse(read).body).toEqual(richBody)
  })

  test("C53: another workspace's note is not-found, and the lists hold no row of it", async () => {
    const mine = await newNote(scopeA(), 'Mine')
    const theirs = await newNote(scopeB(), 'Theirs')
    expect(await getNote(db, scopeA(), theirs.id)).toBe('not-found')
    expect(await updateNote(db, scopeA(), theirs.id, { title: 'X' })).toBe('not-found')
    expect(await getNote(db, scopeB(), theirs.id)).toEqual(theirs)
    const ids = (await listNotes(db, scopeA(), PAGE)).items.map((item) => item.id)
    expect(ids).toContain(mine.id)
    expect(ids).not.toContain(theirs.id)
    expect(await noteAdapter.readable(db, scopeA(), [mine.id, theirs.id])).toEqual(new Set([mine.id]))
    expect((await noteAdapter.titles(db, scopeA(), [mine.id, theirs.id])).get(mine.id)).toBe('Mine')
  })

  test('C54: another active member lists and opens the note, and cannot change it', async () => {
    const note = await newNote(scopeA(a.adminId))
    const reader = scopeA(a.memberId)
    expect(await getNote(db, reader, note.id)).toEqual(note)
    expect((await listNotes(db, reader, PAGE)).items.map((item) => item.id)).toContain(note.id)
    expect(await updateNote(db, reader, note.id, { title: 'Hijacked' })).toBe('forbidden')
    expect(await getNote(db, scopeA(), note.id)).toEqual(note)
  })

  test("an archived member's notes still list for others", async () => {
    const note = await newNote(scopeA(a.archivedId))
    expect((await listNotes(db, scopeA(a.memberId), PAGE)).items.map((item) => item.id)).toContain(note.id)
  })

  test('C55: create and a title change each record one event, the change listing title only', async () => {
    const note = await newNote()
    await updateNote(db, scopeA(), note.id, { title: 'Renamed' })
    await updateNote(db, scopeA(), note.id, { title: 'Renamed' })
    const events = await listActivity(db, scopeA(), { type: 'note', id: note.id }, { readable: everyone })
    if (events === 'not-found') throw new Error('expected the trail')
    expect(events.map((event) => event.action)).toEqual(['updated', 'created'])
    expect(events[0]?.changes).toEqual([{ field: 'title', from: 'Nota', to: 'Renamed' }])
  })

  test('C196, C197: the author deletes; the note is gone and its trail is kept, ended by deleted', async () => {
    const note = await newNote()
    await updateNote(db, scopeA(), note.id, { title: 'Renamed' })
    expect(await deleteNote(db, scopeA(), note.id)).toBe(true)
    expect(await getNote(db, scopeA(), note.id)).toBe('not-found')
    expect((await listNotes(db, scopeA(), PAGE)).items.map((item) => item.id)).not.toContain(note.id)
    expect(await noteAdapter.readable(db, scopeA(), [note.id])).toEqual(new Set())
    const trail = await listActivityOfDeleted(db, scopeA(), { type: 'note', id: note.id })
    expect(trail.map((event) => event.action)).toEqual(['deleted', 'updated', 'created'])
    expect(trail[0]?.actor?.id).toBe(a.ownerId)
    expect(trail[0]?.at).toBeInstanceOf(Date)
    expect(await deleteNote(db, scopeA(), note.id)).toBe('not-found')
  })

  test('C198: another member is forbidden; the note stays and no deleted event is written', async () => {
    const note = await newNote()
    expect(await deleteNote(db, scopeA(a.memberId), note.id)).toBe('forbidden')
    expect(await getNote(db, scopeA(), note.id)).toEqual(note)
    const trail = await listActivityOfDeleted(db, scopeA(), { type: 'note', id: note.id })
    expect(trail.map((event) => event.action)).toEqual(['created'])
  })

  test("C199: another workspace's note is not-found and stays unchanged", async () => {
    const theirs = await newNote(scopeB())
    expect(await deleteNote(db, scopeA(), theirs.id)).toBe('not-found')
    expect(await getNote(db, scopeB(), theirs.id)).toEqual(theirs)
    expect(await listActivityOfDeleted(db, scopeB(), { type: 'note', id: theirs.id })).toHaveLength(1)
  })

  test('the list pages, most recently changed first', async () => {
    const first = await newNote(scopeA(), 'first')
    const second = await newNote(scopeA(), 'second')
    await updateNote(db, scopeA(), first.id, { title: 'first, touched' })
    const { items } = await listNotes(db, scopeA(), { limit: 2, offset: 0 })
    expect(items.map((item) => item.id)).toEqual([first.id, second.id])
    const next = await listNotes(db, scopeA(), { limit: 1, offset: 1 })
    expect(next.items.map((item) => item.id)).toEqual([second.id])
  })
})
