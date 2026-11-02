import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { members, organizations, users } from '@tc96/database/schemas'
import { createTestDb } from '@tc96/database/testing'
import { eq, sql } from 'drizzle-orm'
import { createAdapters } from '../src/adapters'
import { createApiApp } from '../src/app'
import { type Caller, createCaller, signIn } from './caller'
import { createTestAuth, TEST_WEB_URL } from './test-auth'

// L6.1: the order the api denies in (401, then 403, then 422), ids past int4, the client address behind the admin and
// the recorded exception of Better Auth's own answers. In-process on PGlite, through `createCaller`.

let db: Awaited<ReturnType<typeof createTestDb>>
beforeAll(async () => {
  db = await createTestDb()
})
afterAll(() => db.$client.close())

let call: Caller
beforeEach(async () => {
  await db.execute(sql`truncate table users, organizations restart identity cascade`)
  call = createCaller({ db, auth: createTestAuth(db), storage: null })
})

type Person = { id: number; cookie: string }
const person = async (label: string): Promise<Person> => {
  const email = `${label}@example.com`
  const cookie = await signIn(call, { name: `Person ${label}`, email, password: 'correct horse battery' })
  const [row] = await db.select({ id: users.id }).from(users).where(eq(users.email, email))
  if (!row) throw new Error('setup: user')
  return { id: row.id, cookie }
}
const join = async (slug: string, who: Person, archivedAt: Date | null = null) => {
  const [org] = await db
    .insert(organizations)
    .values({ name: `Workspace ${slug}`, slug })
    .returning()
  if (!org) throw new Error('setup: organization')
  await db.insert(members).values({ organizationId: org.id, userId: who.id, role: 'owner', archivedAt })
  return org.id
}

const PAST = 2147483648
const MAX = 2147483647
const problemType = 'application/problem+json'
const pathsOf = (res: { body: unknown }) =>
  ((res.body as { errors?: { path: string[] }[] }).errors ?? []).map((error) => error.path.join('.'))

describe('I72: deny by default, in order', () => {
  const malformed = (path: string, cookie?: string) =>
    call({
      method: 'POST',
      path,
      cookie,
      headers: { 'content-type': 'application/json' },
      rawBody: '{"title": ',
    })

  test('with no cookie, a malformed JSON body is 401 (was 400) on an auth route and on a workspace POST', async () => {
    for (const path of ['/workspaces', '/tasks', '/documents', '/documents/1/confirm', '/notes']) {
      const res = await malformed(path)
      expect(res.status, path).toBe(401)
      expect(res.headers.get('content-type'), path).toStartWith(problemType)
    }
  })

  test('with no cookie, a non-JSON body and an invalid query are 401 too', async () => {
    const form = await call({
      method: 'POST',
      path: '/documents',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      rawBody: 'a=b',
    })
    expect(form.status).toBe(401)
    expect((await call({ method: 'GET', path: '/tasks?limit=abc' })).status).toBe(401)
  })

  test('a first_access user and an archived one are 403 forbidden (was 422) for an invalid body and an invalid query', async () => {
    const fresh = await person('fresh')
    const gone = await person('gone')
    await join('gone-co', gone, new Date())
    for (const who of [fresh, gone]) {
      const body = await call({ method: 'POST', path: '/tasks', cookie: who.cookie, body: { title: '' } })
      expect(body.status, `${who.id} body`).toBe(403)
      expect(body.body).toMatchObject({ type: 'urn:tc96:problem:forbidden', status: 403 })
      const query = await call({ method: 'GET', path: '/tasks?limit=abc', cookie: who.cookie })
      expect(query.status, `${who.id} query`).toBe(403)
      const id = await call({ method: 'GET', path: `/tasks/${PAST}`, cookie: who.cookie })
      expect(id.status, `${who.id} id`).toBe(403)
    }
  })

  test('a first_access user and an archived one are 403 forbidden (was 400) for a malformed JSON body and a non-JSON one', async () => {
    const fresh = await person('fresh')
    const gone = await person('gone')
    await join('gone-co', gone, new Date())
    for (const who of [fresh, gone]) {
      for (const path of ['/tasks', '/notes', '/documents', '/documents/1/confirm']) {
        const json = await malformed(path, who.cookie)
        expect([json.status, json.body], `${who.id} ${path} json`).toEqual([
          403,
          expect.objectContaining({ type: 'urn:tc96:problem:forbidden', status: 403 }),
        ])
        expect(json.headers.get('content-type'), `${who.id} ${path}`).toStartWith(problemType)
      }
      for (const path of ['/documents', '/documents/1/confirm']) {
        const form = await call({
          method: 'POST',
          path,
          cookie: who.cookie,
          headers: { 'content-type': 'application/x-www-form-urlencoded' },
          rawBody: 'a=b',
        })
        expect(form.status, `${who.id} ${path} form`).toBe(403)
      }
    }
  })

  test('a ready member sending the same input gets 422', async () => {
    const ada = await person('ada')
    await join('acme', ada)
    const body = await call({ method: 'POST', path: '/tasks', cookie: ada.cookie, body: { title: '' } })
    expect(body.status).toBe(422)
    expect((await call({ method: 'GET', path: '/tasks?limit=abc', cookie: ada.cookie })).status).toBe(422)
    expect((await call({ method: 'GET', path: `/tasks/${PAST}`, cookie: ada.cookie })).status).toBe(422)
  })

  test('a ready member with a malformed JSON body is still 400', async () => {
    const ada = await person('ada')
    await join('acme', ada)
    expect((await malformed('/tasks', ada.cookie)).status).toBe(400)
  })
})

describe('I70: an id past int4 is 422 naming the field, never 500', () => {
  test('path, query and body ids on tasks and notes; the largest int4 answers as an unknown id does', async () => {
    const ada = await person('ada')
    await join('acme', ada)
    const send = (method: string, path: string, body?: unknown) => call({ method, path, cookie: ada.cookie, body })

    const task = await send('GET', `/tasks/${PAST}`)
    expect([task.status, pathsOf(task)]).toEqual([422, ['id']])
    const note = await send('DELETE', `/notes/${PAST}`)
    expect([note.status, pathsOf(note)]).toEqual([422, ['id']])
    const tag = await send('GET', `/tasks?tag=${PAST}`)
    expect([tag.status, pathsOf(tag)]).toEqual([422, ['tag']])
    const assignee = await send('POST', '/tasks', { title: 'T', assigneeUserId: PAST })
    expect([assignee.status, pathsOf(assignee)]).toEqual([422, ['assigneeUserId']])
    for (const res of [task, note, tag, assignee]) expect(res.headers.get('content-type')).toStartWith(problemType)

    // Only canonical decimal digits are an id: another spelling of one is refused, not read as that id.
    for (const spelling of ['01', '1e3', '0x10', '+1']) {
      const path = await send('GET', `/tasks/${spelling.replace('+', '%2B')}`)
      expect([path.status, pathsOf(path)], spelling).toEqual([422, ['id']])
      const query = await send('GET', `/tasks?tag=${spelling.replace('+', '%2B')}`)
      expect([query.status, pathsOf(query)], spelling).toEqual([422, ['tag']])
    }

    expect((await send('GET', `/tasks/${MAX}`)).status).toBe(404)
    expect((await send('DELETE', `/notes/${MAX}`)).status).toBe(404)
    expect((await send('GET', `/tasks?tag=${MAX}`)).status).toBe(200)
    // An unknown assignee is a 422 about that field today, at 1 and at the largest id alike.
    const unknown = await send('POST', '/tasks', { title: 'T', assigneeUserId: MAX })
    expect([unknown.status, pathsOf(unknown)]).toEqual([422, ['assigneeUserId']])
  })
})

describe('I73: the client address behind the admin', () => {
  const SECRET = 'proxy-secret-of-at-least-32-characters!'
  const PEER = '198.51.100.7'
  const attempt = (caller: Caller, headers: Record<string, string> = {}) =>
    caller({
      method: 'POST',
      path: '/api/auth/sign-in/email',
      origin: TEST_WEB_URL,
      body: { email: 'nobody@example.com', password: 'wrong password 123' },
      headers,
    })
  const limited = (authProxySecret?: string, peer = PEER) =>
    createCaller(
      { db, auth: createTestAuth(db, { rateLimit: { enabled: true, window: 60, max: 100 } }), storage: null },
      { authProxySecret, peerAddress: () => peer },
    )
  const forwarded = (address: string, secret = SECRET) => ({
    'x-tc96-client-ip': address,
    'x-tc96-proxy-secret': secret,
  })
  const statuses = async (caller: Caller, headers: Record<string, string>, times: number) => {
    const seen: number[] = []
    for (let i = 0; i < times; i++) seen.push((await attempt(caller, headers)).status)
    return seen
  }

  test('with the secret, each forwarded address has its own limit', async () => {
    const caller = limited(SECRET, '198.51.100.10')
    const first = await statuses(caller, forwarded('203.0.113.1'), 5)
    expect(first[0]).toBe(401)
    expect(first).toContain(429)
    expect(first.at(-1)).toBe(429)
    expect(await statuses(caller, forwarded('203.0.113.2'), 1)).toEqual([401])
  })

  test('with no secret, or a wrong one, a forged address counts under the connecting peer, never under itself', async () => {
    const caller = limited(SECRET, '198.51.100.11')
    // Four different forged addresses, no secret: they all land on the peer's bucket, which fills.
    const forged: number[] = []
    for (const address of ['203.0.113.10', '203.0.113.11', '203.0.113.12', '203.0.113.13', '203.0.113.14']) {
      forged.push((await attempt(caller, { 'x-tc96-client-ip': address })).status)
    }
    expect(forged[0]).toBe(401)
    expect(forged.at(-1)).toBe(429)
    // The forged address itself was never counted: trusted with the secret, it still has its whole limit.
    expect(await statuses(caller, forwarded('203.0.113.10'), 1)).toEqual([401])
    // A wrong secret is the same as none: the peer's bucket, already full.
    expect((await attempt(caller, forwarded('203.0.113.99', 'x'.repeat(40)))).status).toBe(429)
  })

  test('with AUTH_PROXY_SECRET unset, the header is never trusted', async () => {
    const caller = limited(undefined, '198.51.100.12')
    const seen: number[] = []
    for (const address of ['203.0.113.20', '203.0.113.21', '203.0.113.22', '203.0.113.23', '203.0.113.24']) {
      seen.push((await attempt(caller, forwarded(address))).status)
    }
    expect(seen[0]).toBe(401)
    expect(seen.at(-1)).toBe(429)
  })

  test('a browser calling the api directly is counted under its own peer', async () => {
    const a = limited(SECRET, '198.51.100.13')
    const b = limited(SECRET, '198.51.100.14')
    expect(await statuses(a, {}, 5)).toContain(429)
    expect(await statuses(b, {}, 1)).toEqual([401])
  })

  test('an empty configured secret and an empty header never match: the address is not trusted', async () => {
    const caller = limited('', '198.51.100.16')
    const seen: number[] = []
    for (const address of ['203.0.113.30', '203.0.113.31', '203.0.113.32', '203.0.113.33', '203.0.113.34']) {
      seen.push((await attempt(caller, forwarded(address, ''))).status)
    }
    expect(seen[0]).toBe(401)
    expect(seen.at(-1)).toBe(429)
  })

  test('an address that is not an IP is not trusted, even with the secret', async () => {
    const caller = limited(SECRET, '198.51.100.15')
    const seen: number[] = []
    for (const address of ['not-an-ip', 'also-not', '999.1.1.1', 'nope', 'nada']) {
      seen.push((await attempt(caller, forwarded(address))).status)
    }
    expect(seen.at(-1)).toBe(429)
  })
})

describe('I74: Better Auth keeps its own answers on /api/auth/*', () => {
  test('a closed organization path is a plain 404, not a problem', async () => {
    const ada = await person('ada')
    await join('acme', ada)
    const res = await call({
      method: 'POST',
      path: '/api/auth/organization/update',
      cookie: ada.cookie,
      origin: TEST_WEB_URL,
      body: { data: { name: 'Renamed' } },
    })
    expect(res.status).toBe(404)
    expect(res.headers.get('content-type') ?? '').not.toContain(problemType)
  })

  test('a Better Auth 400 is { message, code }', async () => {
    const res = await call({
      method: 'POST',
      path: '/api/auth/sign-up/email',
      origin: TEST_WEB_URL,
      body: { name: 'Ada', email: 'not-an-email', password: 'correct horse battery' },
    })
    expect(res.status).toBe(400)
    expect(res.headers.get('content-type') ?? '').not.toContain(problemType)
    expect(res.body).toMatchObject({ message: expect.any(String), code: expect.any(String) })
  })

  test('every other unknown route is still a 404 problem', async () => {
    for (const path of ['/nope', '/api/nope', '/documents/1/nope']) {
      const res = await call({ method: 'GET', path })
      expect(res.status, path).toBe(404)
      expect(res.headers.get('content-type'), path).toStartWith(problemType)
    }
  })
})

describe('C229: every api route outside /api/auth/* reads application/json only', () => {
  const forms: [string, Record<string, string>][] = [
    ['urlencoded', { 'content-type': 'application/x-www-form-urlencoded' }],
    ['multipart', { 'content-type': 'multipart/form-data; boundary=x' }],
    ['text/plain', { 'content-type': 'text/plain' }],
    // A string body with no content type is sent as text/plain by the platform.
    ['no content type', {}],
  ]
  const writes = () => {
    const app = createApiApp(
      { db, auth: createTestAuth(db), storage: null, adapters: createAdapters() },
      { webOrigin: TEST_WEB_URL },
    )
    return app.routes
      .filter((route) => !['GET', 'HEAD', 'OPTIONS'].includes(route.method) && !route.path.includes('/api/auth/'))
      .map((route) => ({ method: route.method, path: route.path.replace(/:[A-Za-z]+/g, '1') }))
  }
  const rowCount = async () => {
    const result = await db.execute(sql`select
      (select count(*) from users) + (select count(*) from organizations) + (select count(*) from members) as n`)
    return result.rows[0]
  }

  test('a ready member gets 415 problem+json on every write route, for every non-JSON body, and no row changes', async () => {
    const ada = await person('ada')
    await join('acme', ada)
    const routes = writes()
    expect(routes.length).toBeGreaterThan(20)
    const before = await rowCount()
    for (const { method, path } of routes) {
      for (const [label, headers] of forms) {
        const res = await call({ method, path, cookie: ada.cookie, rawBody: 'a=b', headers })
        expect(res.status, `${method} ${path} ${label}`).toBe(415)
        expect(res.headers.get('content-type'), `${method} ${path} ${label}`).toStartWith(problemType)
      }
    }
    expect(await rowCount()).toEqual(before)
  })

  test('no session is 401 and a not-ready member 403, before the 415; JSON still reaches validation', async () => {
    const fresh = await person('fresh')
    const ada = await person('ada')
    await join('acme', ada)
    const form = { rawBody: 'a=b', headers: { 'content-type': 'application/x-www-form-urlencoded' } }
    for (const { method, path } of writes()) {
      expect((await call({ method, path, ...form })).status, `${method} ${path} anon`).toBe(401)
      // `/workspaces` is the door a first-access member goes through: not-ready is allowed there, so it is a 415.
      const expected = path === '/workspaces' ? 415 : 403
      expect((await call({ method, path, cookie: fresh.cookie, ...form })).status, `${method} ${path} fresh`).toBe(
        expected,
      )
    }
    expect((await call({ method: 'POST', path: '/tasks', cookie: ada.cookie, body: { title: '' } })).status).toBe(422)
  })
})

describe('I89: Better Auth user image is absent, null or an https URL within 2048 characters', () => {
  const longUrl = (length: number) => 'https://example.com/'.padEnd(length, 'a')
  const signUp = (n: number, image?: unknown) =>
    call({
      method: 'POST',
      path: '/api/auth/sign-up/email',
      origin: TEST_WEB_URL,
      body: { name: `Person ${n}`, email: `p${n}@example.com`, password: 'correct horse battery', image },
    })

  test('sign-up refuses a long, non-https or malformed image and accepts null and a bounded https URL', async () => {
    let n = 0
    for (const image of [longUrl(2049), 'javascript:x', 'http://x', 'data:image/png;base64,AAAA', 'not a url']) {
      expect((await signUp(++n, image)).status, String(image).slice(0, 20)).toBe(400)
    }
    // Better Auth's own sign-up schema takes `image` as a string or nothing; `null` is accepted on update-user only.
    for (const image of [undefined, longUrl(2048), 'https://example.com/a.png']) {
      expect((await signUp(++n, image)).status, String(image).slice(0, 20)).toBe(200)
    }
  })

  test('update-user holds the same bound, and GET /users never returns an image, stored oversized one included', async () => {
    const ada = await person('ada')
    await join('acme', ada)
    const update = (image: unknown) =>
      call({ method: 'POST', path: '/api/auth/update-user', cookie: ada.cookie, origin: TEST_WEB_URL, body: { image } })
    for (const image of [longUrl(2049), 'javascript:x', 'http://x', 'data:text/html,x']) {
      expect((await update(image)).status, String(image).slice(0, 20)).toBe(400)
    }
    expect((await update(longUrl(2048))).status).toBe(200)
    expect((await update(null)).status).toBe(200)
    await db
      .update(users)
      .set({ image: 'x'.repeat(5_000_000) })
      .where(eq(users.id, ada.id))
    const list = await call({ method: 'GET', path: '/users', cookie: ada.cookie })
    expect(list.status).toBe(200)
    expect(JSON.stringify(list.body)).not.toContain('xxxx')
    expect((list.body as { items: object[] }).items[0]).not.toHaveProperty('image')
  })
})
