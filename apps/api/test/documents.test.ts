import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { Glob } from 'bun'
import {
  DOCUMENT_QUOTA_BYTES,
  MAX_OPEN_UPLOADS,
  sweepExpiredUploads,
  UPLOAD_EXPIRES_IN,
  UPLOAD_SETTLE_AFTER,
} from '@tc96/documents'
import { documents, members, organizations, users } from '@tc96/database/schemas'
import { createTestDb } from '@tc96/database/testing'
import { createStorageClient, documentKey, type StorageClient } from '@tc96/storage'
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
  // What the api passed besides the key, in call order.
  const options = {
    upload: [] as { contentType: string; expiresIn?: number }[],
    download: [] as { fileName?: string; expiresIn?: number; contentType?: string }[],
  }
  const client: StorageClient = {
    presignUpload: (key, o) => {
      keys.signedUpload.push(key)
      options.upload.push(o)
      return `https://bucket.example/${key}?sig=up`
    },
    presignDownload: (key, o) => {
      keys.signedDownload.push(key)
      options.download.push(o ?? {})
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
    listObjects: async () => ({
      objects: [...objects].map(([key, size]) => ({ key, size, lastModified: new Date(0) })),
      next: null,
    }),
  }
  return { client, objects, keys, options }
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
})

describe('document removal', () => {
  const rowExists = async (id: number) =>
    (await db.select({ id: documents.id }).from(documents).where(eq(documents.id, id))).length > 0
  // The removal events on a record's trail, read through the activity route (only @tc96/activity reads the table).
  const events = async (who: Person, target: { type: string; id: number }) =>
    (
      (await send('GET', `/records/${target.type}/${target.id}/activity`, who)).body as {
        action: string
        documentName: string | null
      }[]
    ).filter((event) => event.action === 'document_removed')
  const listIds = async (who: Person, target: { type: string; id: number }) =>
    (
      (await send('GET', `/documents?recordType=${target.type}&recordId=${target.id}`, who)).body as { id: number }[]
    ).map((d) => d.id)

  test('401 without a cookie', async () => {
    expect((await call({ method: 'DELETE', path: '/documents/1' })).status).toBe(401)
  })

  test('C191: the uploader removes a file: the object goes first, then the row, and download is 404', async () => {
    const { ada, acme, entry } = await setup()
    const id = await available(ada, acme, entry)
    let rowAtDelete: boolean | undefined
    storage.client.deleteObject = async (key) => {
      rowAtDelete = await rowExists(id)
      storage.keys.deleted.push(key)
      storage.objects.delete(key)
    }
    const res = await send('DELETE', `/documents/${id}`, ada)
    expect(res.status).toBe(204)
    expect(rowAtDelete).toBe(true)
    expect(storage.keys.deleted).toEqual([documentKey(acme, id)])
    expect(await rowExists(id)).toBe(false)
    expect(await listIds(ada, entry)).toEqual([])
    expect((await send('GET', `/documents/${id}/download`, ada)).status).toBe(404)
  })

  test('C192: another reader is 403, a non-reader 404, and nothing is deleted', async () => {
    const { ada, bob, acme, entry } = await setup()
    const task = await createTask(db, { organizationId: acme, userId: ada.id }, {
      title: 'Secret',
      visibility: 'restricted',
    } as never)
    if (typeof task === 'string') throw new Error('setup: task')
    const open = await available(ada, acme, entry)
    const closed = await available(ada, acme, { type: 'task', id: task.id })

    const forbidden = await send('DELETE', `/documents/${open}`, bob)
    expect(forbidden.status).toBe(403)
    expect(forbidden.headers.get('content-type')).toStartWith('application/problem+json')
    expect(forbidden.body).toMatchObject({ type: 'urn:tc96:problem:forbidden', status: 403 })
    expect((await send('DELETE', `/documents/${closed}`, bob)).status).toBe(404)
    expect(await rowExists(open)).toBe(true)
    expect(await rowExists(closed)).toBe(true)
    expect(storage.keys.deleted).toEqual([])
  })

  test("another workspace's document is 404", async () => {
    const { ada, eve, other, theirs } = await setup()
    const theirDoc = await available(eve, other, theirs)
    expect((await send('DELETE', `/documents/${theirDoc}`, ada)).status).toBe(404)
    expect(await rowExists(theirDoc)).toBe(true)
  })

  test('C193: storage null: a file is 503 and stays, a link is removed', async () => {
    const { ada, acme, entry } = await setup()
    const file = await available(ada, acme, entry)
    const link = idOf(
      await send('POST', '/documents', ada, { kind: 'link', target: entry, name: 'Spec', url: 'https://example.com' }),
    )
    call = build(null)
    const refused = await send('DELETE', `/documents/${file}`, ada)
    expect(refused.status).toBe(503)
    expect(refused.headers.get('content-type')).toStartWith('application/problem+json')
    expect(refused.body).toMatchObject({ type: 'urn:tc96:problem:storage-unavailable' })
    expect(await rowExists(file)).toBe(true)
    expect((await send('DELETE', `/documents/${link}`, ada)).status).toBe(204)
    expect(await rowExists(link)).toBe(false)
  })

  test('C194: a failing object delete is 502 storage-failed: row kept, downloadable, no event', async () => {
    const { ada, acme, entry } = await setup()
    const id = await available(ada, acme, entry)
    storage.client.deleteObject = async () => {
      throw new Error('bucket down')
    }
    const res = await send('DELETE', `/documents/${id}`, ada)
    expect(res.status).toBe(502)
    expect(res.headers.get('content-type')).toStartWith('application/problem+json')
    expect(res.body).toMatchObject({ type: 'urn:tc96:problem:storage-failed', status: 502 })
    expect(JSON.stringify(res.body)).not.toContain('bucket down')
    expect(await listIds(ada, entry)).toEqual([id])
    expect((await send('GET', `/documents/${id}/download`, ada)).status).toBe(200)
    expect(await events(ada, entry)).toEqual([])
  })

  test('C195: a removal adds one document_removed event with the name to the trail', async () => {
    const { ada, acme, entry } = await setup()
    const id = await available(ada, acme, entry)
    expect((await send('DELETE', `/documents/${id}`, ada)).status).toBe(204)
    const found = await events(ada, entry)
    expect(found).toHaveLength(1)
    expect(found[0]).toMatchObject({ documentName: 'contract.pdf' })
  })

  test('C216: the object is gone and the commit fails: 500, still listed; a repeat is 204', async () => {
    const { ada, acme, entry } = await setup()
    const id = await available(ada, acme, entry)
    // The database fails its next transaction only, then behaves.
    let failNext = false
    const flaky = new Proxy(db, {
      get(target, prop) {
        const value = Reflect.get(target, prop, target)
        if (prop === 'transaction') {
          return (...args: unknown[]) => {
            if (failNext) {
              failNext = false
              return Promise.reject(new Error('commit failed'))
            }
            return (value as (...a: unknown[]) => unknown).apply(target, args)
          }
        }
        return typeof value === 'function' ? value.bind(target) : value
      },
    })
    const flakyCall = createCaller({ db: flaky, auth: createTestAuth(db), storage: storage.client })
    failNext = true
    const first = await flakyCall({ method: 'DELETE', path: `/documents/${id}`, cookie: ada.cookie })
    expect(first.status).toBe(500)
    expect(storage.keys.deleted).toEqual([documentKey(acme, id)])
    expect(await listIds(ada, entry)).toEqual([id])

    const again = await flakyCall({ method: 'DELETE', path: `/documents/${id}`, cookie: ada.cookie })
    expect(again.status).toBe(204)
    expect(storage.keys.deleted).toEqual([documentKey(acme, id), documentKey(acme, id)])
    expect(await rowExists(id)).toBe(false)
  })

  test("AC-13: another member removing someone's pending file gets 404, nothing is deleted", async () => {
    const { ada, bob, entry } = await setup()
    const id = idOf(await send('POST', '/documents', ada, fileBody(entry)))
    const res = await send('DELETE', `/documents/${id}`, bob)
    expect(res.status).toBe(404)
    expect(await rowExists(id)).toBe(true)
    expect(storage.keys.deleted).toEqual([])
    expect(await events(ada, entry)).toEqual([])
  })

  test('C217: the uploader removes a pending file: 204, the object delete called, the row gone', async () => {
    const { ada, acme, entry } = await setup()
    const id = idOf(await send('POST', '/documents', ada, fileBody(entry)))
    expect((await send('DELETE', `/documents/${id}`, ada)).status).toBe(204)
    expect(storage.keys.deleted).toEqual([documentKey(acme, id)])
    expect(await rowExists(id)).toBe(false)
  })
})

describe('api hardening (L6.1)', () => {
  test('C220: with the cap at N, the next file reserve is 409 upload-limit with no row and no URL; N - 1 is 201', async () => {
    const { ada, bob, acme, entry } = await setup()
    const ids: number[] = []
    for (let i = 0; i < MAX_OPEN_UPLOADS - 1; i++) {
      const res = await send('POST', '/documents', ada, fileBody(entry))
      expect(res.status).toBe(201)
      ids.push(idOf(res))
    }
    const nth = await send('POST', '/documents', ada, fileBody(entry))
    expect(nth.status).toBe(201)
    ids.push(idOf(nth))

    const rows = await rowsOf()
    const signed = storage.keys.signedUpload.length
    const refused = await send('POST', '/documents', ada, fileBody(entry))
    expect(refused.status).toBe(409)
    expect(refused.headers.get('content-type')).toStartWith('application/problem+json')
    expect(refused.body).toMatchObject({ type: 'urn:tc96:problem:upload-limit', status: 409 })
    expect(await rowsOf()).toBe(rows)
    expect(storage.keys.signedUpload.length).toBe(signed)

    // Another member of the workspace is unaffected, and a link is never capped.
    expect((await send('POST', '/documents', bob, fileBody(entry))).status).toBe(201)
    const link = await send('POST', '/documents', ada, {
      kind: 'link',
      target: entry,
      name: 'L',
      url: 'https://example.com',
    })
    expect(link.status).toBe(201)

    // A confirm frees a slot.
    storage.objects.set(documentKey(acme, ids[0]!), 1000)
    expect((await send('POST', `/documents/${ids[0]}/confirm`, ada)).status).toBe(200)
    expect((await send('POST', '/documents', ada, fileBody(entry))).status).toBe(201)
  })

  test('C221: a confirm of a swept document is 404', async () => {
    const { ada, acme, entry } = await setup()
    const id = idOf(await send('POST', '/documents', ada, fileBody(entry)))
    storage.objects.set(documentKey(acme, id), 1000)
    // The upload URL expired and the grace for a PUT still running has passed: the reserve is older than both.
    await db
      .update(documents)
      .set({ createdAt: new Date(Date.now() - (UPLOAD_SETTLE_AFTER + 5) * 1000) })
      .where(eq(documents.id, id))
    expect(await sweepExpiredUploads(db, storage.client, new Date())).toEqual({ removed: 1, failed: 0 })
    expect(storage.keys.deleted).toEqual([documentKey(acme, id)])
    expect((await send('POST', `/documents/${id}/confirm`, ada)).status).toBe(404)
  })

  test('I66: the upload URL is signed with the documents expiry, below the default of 300 s', async () => {
    const { ada, entry } = await setup()
    expect(UPLOAD_EXPIRES_IN).toBeLessThan(300)
    expect(UPLOAD_EXPIRES_IN).toBeGreaterThan(0)
    expect((await send('POST', '/documents', ada, fileBody(entry))).status).toBe(201)
    expect(storage.options.upload).toEqual([{ contentType: 'application/pdf', expiresIn: UPLOAD_EXPIRES_IN }])

    // A real client signing with fake credentials carries the same value.
    const real = createStorageClient({
      accountId: 'acct',
      accessKeyId: 'AKIAFAKE',
      secretAccessKey: 'fake',
      bucket: 'b',
    })
    const url = new URL(
      real.presignUpload(documentKey(1, 2), { contentType: 'text/plain', expiresIn: UPLOAD_EXPIRES_IN }),
    )
    expect(url.searchParams.get('X-Amz-Expires')).toBe(String(UPLOAD_EXPIRES_IN))
  })

  test('I67: a text/html file downloads with a type the api chose and an attachment name; confirm keeps the declared type', async () => {
    const { ada, acme, entry } = await setup()
    const reserved = await send('POST', '/documents', ada, {
      ...fileBody(entry),
      name: 'page.html',
      contentType: 'text/html',
    })
    const id = idOf(reserved)
    storage.objects.set(documentKey(acme, id), 4321)
    const confirmed = await send('POST', `/documents/${id}/confirm`, ada)
    expect(confirmed.body).toMatchObject({ contentType: 'text/html', sizeBytes: 4321, status: 'available' })
    // The stored object tells the api its size and nothing else.
    expect(Object.keys((await db.select().from(documents).where(eq(documents.id, id)))[0] ?? {})).toContain(
      'contentType',
    )

    expect((await send('GET', `/documents/${id}/download`, ada)).status).toBe(200)
    const [passed] = storage.options.download
    expect(passed?.fileName).toBe('page.html')
    expect(passed?.contentType).toBeString()
    expect(passed?.contentType).not.toBe('text/html')
    expect(passed?.contentType?.toLowerCase()).not.toContain('html')
  })

  test('I69: a multipart or urlencoded body on the documents POSTs is 415 as a problem; JSON is 201', async () => {
    const { ada, acme, entry } = await setup()
    const form = new FormData()
    form.set('kind', 'file')
    form.set('name', 'a.pdf')
    const bodies: [string, string | FormData | URLSearchParams, Record<string, string>][] = [
      ['multipart/form-data', form, {}],
      [
        'application/x-www-form-urlencoded',
        new URLSearchParams({ kind: 'file', name: 'a.pdf' }),
        { 'content-type': 'application/x-www-form-urlencoded' },
      ],
      // A urlencoded body that happens to be valid JSON is still not read.
      [
        'urlencoded JSON text',
        JSON.stringify(fileBody(entry)),
        { 'content-type': 'application/x-www-form-urlencoded' },
      ],
    ]
    const rows = await rowsOf()
    for (const [label, rawBody, headers] of bodies) {
      for (const path of ['/documents', '/documents/1/confirm']) {
        const res = await call({ method: 'POST', path, cookie: ada.cookie, rawBody, headers })
        expect(res.status, `${label} ${path}`).toBe(415)
        expect(res.headers.get('content-type'), `${label} ${path}`).toStartWith('application/problem+json')
      }
    }
    expect(await rowsOf()).toBe(rows)
    expect(storage.keys).toEqual({ signedUpload: [], signedDownload: [], stat: [], deleted: [] })

    const json = await send('POST', '/documents', ada, fileBody(entry))
    expect(json.status).toBe(201)
    storage.objects.set(documentKey(acme, idOf(json)), 1000)
    expect((await send('POST', `/documents/${idOf(json)}/confirm`, ada)).status).toBe(200)
  })

  test('I70: an id past int4 is 422 naming the field, never 500; the largest int4 is 404 like any unknown id', async () => {
    const { ada, entry } = await setup()
    const past = 2147483648
    const max = 2147483647
    const named = (res: { body: unknown }, field: string) =>
      (res.body as { errors?: { path: string[] }[] }).errors?.some((e) => e.path.includes(field)) ?? false

    const path = await send('GET', `/documents/${past}/download`, ada)
    expect([path.status, named(path, 'id')]).toEqual([422, true])
    const confirm = await send('POST', `/documents/${past}/confirm`, ada)
    expect([confirm.status, named(confirm, 'id')]).toEqual([422, true])
    const query = await send('GET', `/documents?recordType=agenda_entry&recordId=${past}`, ada)
    expect([query.status, named(query, 'recordId')]).toEqual([422, true])
    const body = await send('POST', '/documents', ada, fileBody({ type: 'agenda_entry', id: past }))
    expect([body.status, named(body, 'id')]).toEqual([422, true])
    expect(body.headers.get('content-type')).toStartWith('application/problem+json')

    expect((await send('GET', `/documents/${max}/download`, ada)).status).toBe(404)
    expect((await send('GET', `/documents?recordType=agenda_entry&recordId=${max}`, ada)).status).toBe(404)
    const target = await send('POST', '/documents', ada, fileBody({ type: 'agenda_entry', id: max }))
    expect([target.status, (target.body as { title: string }).title]).toEqual([404, 'Target not found'])
    expect(entry.id).toBeLessThan(max)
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
