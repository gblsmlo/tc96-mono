import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { Glob } from 'bun'
import { DOCUMENT_QUOTA_BYTES } from '@tc96/documents'
import { documents, members, organizations, users } from '@tc96/database/schemas'
import { createTestDb } from '@tc96/database/testing'
import { documentKey, type StorageClient } from '@tc96/storage'
import { createTask } from '@tc96/tasks'
import { count, eq, sql } from 'drizzle-orm'
import { type Caller, createCaller, signIn } from './caller'
import { createTestAuth } from './test-auth'

// The documents routes in-process on PGlite with a fake storage client: real sessions, memberships written straight
// into the tables, and every key the api signs, stats or deletes recorded.

let db: Awaited<ReturnType<typeof createTestDb>>
beforeAll(async () => {
  db = await createTestDb()
})
afterAll(() => db.$client.close())

const fakeStorage = () => {
  const objects = new Map<string, number>()
  const keys = {
    signedUpload: [] as string[],
    signedDownload: [] as string[],
    stat: [] as string[],
    deleted: [] as string[],
  }
  const client: StorageClient = {
    presignUpload: (key) => {
      keys.signedUpload.push(key)
      return `https://bucket.example/${key}?sig=up`
    },
    presignDownload: (key) => {
      keys.signedDownload.push(key)
      return `https://bucket.example/${key}?sig=down`
    },
    stat: async (key) => {
      keys.stat.push(key)
      const size = objects.get(key)
      return size === undefined ? null : { size }
    },
    deleteObject: async (key) => {
      keys.deleted.push(key)
      objects.delete(key)
    },
  }
  return { client, objects, keys }
}

let storage: ReturnType<typeof fakeStorage>
let call: Caller
const build = (client: StorageClient | null) => createCaller({ db, auth: createTestAuth(db), storage: client })
beforeEach(async () => {
  await db.execute(sql`truncate table users, organizations restart identity cascade`)
  storage = fakeStorage()
  call = build(storage.client)
})

type Person = { id: number; cookie: string }
const person = async (label: string): Promise<Person> => {
  const email = `${label}@example.com`
  const cookie = await signIn(call, { name: `Person ${label}`, email, password: 'correct horse battery' })
  const [row] = await db.select({ id: users.id }).from(users).where(eq(users.email, email))
  if (!row) throw new Error('setup: user')
  return { id: row.id, cookie }
}
const workspace = async (slug: string, ...who: Person[]) => {
  const [row] = await db
    .insert(organizations)
    .values({ name: `Workspace ${slug}`, slug })
    .returning()
  if (!row) throw new Error('setup: organization')
  for (const [index, member] of who.entries()) {
    await db
      .insert(members)
      .values({ organizationId: row.id, userId: member.id, role: index === 0 ? 'owner' : 'member' })
  }
  return row.id
}

const send = (method: string, path: string, who: Person, body?: unknown) =>
  call({ method, path, cookie: who.cookie, body })
const idOf = (res: { body: unknown }) => (res.body as { id: number }).id
const entryBody = { title: 'Kickoff', startsAt: '2026-05-01T10:00:00Z', endsAt: '2026-05-01T11:00:00Z' }

// Ada and Bob share `acme`; Eve is alone in `other`. Each has an agenda entry to attach to.
const setup = async () => {
  const [ada, bob, eve] = [await person('ada'), await person('bob'), await person('eve')] as [Person, Person, Person]
  const acme = await workspace('acme', ada, bob)
  const other = await workspace('other', eve)
  const entry = { type: 'agenda_entry' as const, id: idOf(await send('POST', '/agenda', ada, entryBody)) }
  const theirs = { type: 'agenda_entry' as const, id: idOf(await send('POST', '/agenda', eve, entryBody)) }
  return { ada, bob, eve, acme, other, entry, theirs }
}

const fileBody = (target: { type: string; id: number }, sizeBytes = 1000) => ({
  kind: 'file',
  target,
  name: 'contract.pdf',
  sizeBytes,
  contentType: 'application/pdf',
})

// Reserve, upload (the fake object appears) and confirm: an available file.
const available = async (who: Person, orgId: number, target: { type: string; id: number }, size = 1000) => {
  const reserved = await send('POST', '/documents', who, fileBody(target, size))
  expect(reserved.status).toBe(201)
  const id = idOf(reserved)
  storage.objects.set(documentKey(orgId, id), size)
  expect((await send('POST', `/documents/${id}/confirm`, who)).status).toBe(200)
  return id
}

const rowsOf = async () => (await db.select({ total: count() }).from(documents))[0]?.total

describe('documents routes', () => {
  test('401 without a cookie', async () => {
    for (const [method, path] of [
      ['GET', '/documents?recordType=task&recordId=1'],
      ['POST', '/documents'],
      ['POST', '/documents/1/confirm'],
      ['GET', '/documents/1/download'],
    ] as const) {
      const res = await call({ method, path, body: method === 'POST' ? {} : undefined })
      expect(res.status, `${method} ${path}`).toBe(401)
    }
  })

  test('reserve answers 201 with an upload URL, confirm 200, and the list shows it', async () => {
    const { ada, acme, entry } = await setup()
    const reserved = await send('POST', '/documents', ada, fileBody(entry))
    expect(reserved.status).toBe(201)
    expect(reserved.body).toMatchObject({ kind: 'file', status: 'pending', createdBy: { id: ada.id } })
    expect((reserved.body as { uploadUrl: string }).uploadUrl).toContain(documentKey(acme, idOf(reserved)))
    expect(reserved.body).not.toHaveProperty('organizationId')

    storage.objects.set(documentKey(acme, idOf(reserved)), 1234)
    const confirmed = await send('POST', `/documents/${idOf(reserved)}/confirm`, ada)
    expect(confirmed.body).toMatchObject({ status: 'available', sizeBytes: 1234 })

    const list = await send('GET', `/documents?recordType=agenda_entry&recordId=${entry.id}`, ada)
    expect(list.status).toBe(200)
    expect((list.body as { id: number }[]).map((d) => d.id)).toEqual([idOf(reserved)])
  })

  test('an invalid body is 422 as a problem, with no echo', async () => {
    const { ada, entry } = await setup()
    const res = await send('POST', '/documents', ada, { ...fileBody(entry), sizeBytes: -1, secret: 'leak-me' })
    expect(res.status).toBe(422)
    expect(res.headers.get('content-type')).toStartWith('application/problem+json')
    expect(JSON.stringify(res.body)).not.toContain('leak-me')
  })

  test('I25: every key signed, stat-ed and deleted starts with org/<caller org>/', async () => {
    const { ada, acme, entry } = await setup()
    const id = await available(ada, acme, entry)
    expect((await send('GET', `/documents/${id}/download`, ada)).status).toBe(200)
    // An over-quota confirm makes the api delete the object.
    const second = idOf(await send('POST', '/documents', ada, fileBody(entry, 10)))
    storage.objects.set(documentKey(acme, second), DOCUMENT_QUOTA_BYTES)
    await send('POST', `/documents/${second}/confirm`, ada)

    const all = [
      ...storage.keys.signedUpload,
      ...storage.keys.signedDownload,
      ...storage.keys.stat,
      ...storage.keys.deleted,
    ]
    expect(storage.keys.signedUpload.length).toBeGreaterThan(0)
    expect(storage.keys.signedDownload.length).toBeGreaterThan(0)
    expect(storage.keys.stat.length).toBeGreaterThan(0)
    expect(storage.keys.deleted.length).toBeGreaterThan(0)
    for (const key of all) expect(key.startsWith(`org/${acme}/`), key).toBe(true)
  })

  test('C101: storage null answers 503 for a file reserve and a download, and writes nothing', async () => {
    call = build(null)
    const { ada, entry } = await setup()
    const res = await send('POST', '/documents', ada, fileBody(entry))
    expect(res.status).toBe(503)
    expect(res.headers.get('content-type')).toStartWith('application/problem+json')
    expect(res.body).toMatchObject({ type: 'urn:tc96:problem:storage-unavailable', status: 503 })
    expect(await rowsOf()).toBe(0)
    expect((await send('GET', '/documents/1/download', ada)).status).toBe(503)
    expect((await send('POST', '/documents/1/confirm', ada)).status).toBe(503)
  })

  test('C102: storage null still creates a link, and the list shows it', async () => {
    call = build(null)
    const { ada, entry } = await setup()
    const res = await send('POST', '/documents', ada, {
      kind: 'link',
      target: entry,
      name: 'Spec',
      url: 'https://example.com/spec',
    })
    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({ kind: 'link', status: 'available', url: 'https://example.com/spec' })
    expect(res.body).not.toHaveProperty('uploadUrl')
    const list = await send('GET', `/documents?recordType=agenda_entry&recordId=${entry.id}`, ada)
    expect((list.body as { id: number }[]).map((d) => d.id)).toEqual([idOf(res)])
  })

  test('C103: the quota refuses a reserve over it, accepts exactly it, and refuses a confirm over it', async () => {
    const { ada, acme, entry } = await setup()
    expect((await send('POST', '/documents', ada, fileBody(entry, DOCUMENT_QUOTA_BYTES + 1))).status).toBe(422)

    // A confirm whose stored size fits, then one whose stored size does not.
    const first = idOf(await send('POST', '/documents', ada, fileBody(entry, 10)))
    storage.objects.set(documentKey(acme, first), DOCUMENT_QUOTA_BYTES - 5)
    expect((await send('POST', `/documents/${first}/confirm`, ada)).status).toBe(200)

    expect((await send('POST', '/documents', ada, fileBody(entry, 6))).status).toBe(409)
    const second = await send('POST', '/documents', ada, fileBody(entry, 5))
    expect(second.status).toBe(201)
    storage.objects.set(documentKey(acme, idOf(second)), 6)
    const over = await send('POST', `/documents/${idOf(second)}/confirm`, ada)
    expect(over.status).toBe(409)
    expect(over.body).toMatchObject({ type: 'urn:tc96:problem:quota-exceeded' })
    const [row] = await db
      .select({ status: documents.status })
      .from(documents)
      .where(eq(documents.id, idOf(second)))
    expect(row?.status).toBe('pending')
    expect(storage.keys.deleted).toEqual([documentKey(acme, idOf(second))])
  })

  test('C103: a reserve of exactly the quota is accepted', async () => {
    const { ada, entry } = await setup()
    expect((await send('POST', '/documents', ada, fileBody(entry, DOCUMENT_QUOTA_BYTES))).status).toBe(201)
  })

  test('C104: only the uploader confirms; a second confirm is 409 already-available', async () => {
    const { ada, bob, acme, entry } = await setup()
    const id = idOf(await send('POST', '/documents', ada, fileBody(entry)))
    storage.objects.set(documentKey(acme, id), 1000)
    expect((await send('POST', `/documents/${id}/confirm`, bob)).status).toBe(404)
    expect((await send('POST', `/documents/${id}/confirm`, ada)).status).toBe(200)
    const again = await send('POST', `/documents/${id}/confirm`, ada)
    expect(again.status).toBe(409)
    expect(again.body).toMatchObject({ type: 'urn:tc96:problem:already-available' })
  })

  test('C105: download follows the target: a member who reads it gets a URL, one who cannot gets 404', async () => {
    const { ada, bob, acme, entry } = await setup()
    // A restricted task of Ada's: Bob cannot read it, so he cannot read its documents.
    const task = await createTask(db, { organizationId: acme, userId: ada.id }, {
      title: 'Secret',
      visibility: 'restricted',
    } as never)
    if (typeof task === 'string') throw new Error('setup: task')
    const restricted = { type: 'task' as const, id: task.id }

    const open = await available(ada, acme, entry)
    const closed = await available(ada, acme, restricted)

    const bobOpen = await send('GET', `/documents/${open}/download`, bob)
    expect(bobOpen.status).toBe(200)
    expect((bobOpen.body as { url: string }).url).toContain(documentKey(acme, open))
    expect((await send('GET', `/documents/${closed}/download`, ada)).status).toBe(200)
    expect((await send('GET', `/documents/${closed}/download`, bob)).status).toBe(404)
    expect((await send('GET', `/documents?recordType=task&recordId=${restricted.id}`, bob)).status).toBe(404)
    expect((await send('POST', '/documents', bob, fileBody(restricted))).status).toBe(404)
  })

  test("C106: another workspace's document and target are 404", async () => {
    const { ada, eve, other, theirs } = await setup()
    const theirDoc = await available(eve, other, theirs)
    expect((await send('POST', `/documents/${theirDoc}/confirm`, ada)).status).toBe(404)
    expect((await send('GET', `/documents/${theirDoc}/download`, ada)).status).toBe(404)
    expect((await send('POST', '/documents', ada, fileBody(theirs))).status).toBe(404)
    expect(
      (await send('POST', '/documents', ada, { kind: 'link', target: theirs, name: 'x', url: 'https://example.com' }))
        .status,
    ).toBe(404)
    expect((await send('GET', `/documents?recordType=agenda_entry&recordId=${theirs.id}`, ada)).status).toBe(404)
  })

  test('C189: confirm without a stored object is 409 upload-missing and the document stays pending', async () => {
    const { ada, entry } = await setup()
    const id = idOf(await send('POST', '/documents', ada, fileBody(entry)))
    const res = await send('POST', `/documents/${id}/confirm`, ada)
    expect(res.status).toBe(409)
    expect(res.headers.get('content-type')).toStartWith('application/problem+json')
    expect(res.body).toMatchObject({ type: 'urn:tc96:problem:upload-missing' })
    const [row] = await db.select({ status: documents.status }).from(documents).where(eq(documents.id, id))
    expect(row?.status).toBe('pending')
    // Pending: another member's list and a download do not see it as available.
    expect((await send('GET', `/documents/${id}/download`, ada)).status).toBe(404)
  })

  test('there is no delete route yet', async () => {
    const { ada, acme, entry } = await setup()
    const id = await available(ada, acme, entry)
    expect([404, 405]).toContain((await send('DELETE', `/documents/${id}`, ada)).status)
  })
})

describe('api surface', () => {
  test('I26: no route schema under apps/api/src declares a file or multipart body', async () => {
    const offenders: string[] = []
    for await (const path of new Glob('**/*.ts').scan({ cwd: `${import.meta.dir}/../src`, absolute: true })) {
      const text = await Bun.file(path).text()
      if (/multipart|formData|\bt\.File\b|\bt\.Files\b|z\.file\(|fileType\(/i.test(text)) offenders.push(path)
    }
    expect(offenders).toEqual([])
  })
})
