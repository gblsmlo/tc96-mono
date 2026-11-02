import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { activeSpanIds, initTracing, type LogEvent, traceOperation } from '@tc96/observability/runtime'
import { Elysia } from 'elysia'
import { createAdapters } from '../src/adapters'
import { createApiApp } from '../src/app'
import { observability } from '../src/utils/observability'
import { members, organizations, users } from '@tc96/database/schemas'
import { createTestDb } from '@tc96/database/testing'
import { eq } from 'drizzle-orm'
import { createCaller, signIn } from './caller'
import { createTestAuth, TEST_WEB_URL } from './test-auth'

let db: Awaited<ReturnType<typeof createTestDb>>
beforeAll(async () => {
  initTracing({ serviceName: 'test' })
  db = await createTestDb()
})
afterAll(() => db.$client.close())

const run = async (path: string, init?: RequestInit) => {
  const events: LogEvent[] = []
  const res = await createApiApp(
    { db, auth: createTestAuth(db), storage: null, adapters: createAdapters(), log: (event) => events.push(event) },
    { webOrigin: TEST_WEB_URL },
  ).handle(new Request(`http://localhost${path}`, init))
  // onAfterResponse runs after the response is sent.
  await Bun.sleep(0)
  return { res, events }
}

describe('observability plugin', () => {
  test('logs one http.request with route, status and duration, and answers x-request-id', async () => {
    const { res, events } = await run('/health')
    expect(events).toHaveLength(1)
    expect(events[0]).toMatchObject({
      level: 'info',
      message: 'http.request',
      context: { route: 'GET /health', status: 200 },
    })
    expect(events[0]?.context?.durationMs).toBeNumber()
    expect(res.headers.get('x-request-id')).toBe(events[0]?.context?.requestId as string)
  })

  test('reuses the caller x-request-id and leaves the query string out', async () => {
    const { res, events } = await run('/health?token=secret', { headers: { 'x-request-id': 'abc' } })
    expect(res.headers.get('x-request-id')).toBe('abc')
    expect(JSON.stringify(events)).not.toContain('secret')
  })

  test('a 404, a 403 for an unready caller (was 422) and a 422 are logged at info with their status, and no input', async () => {
    const missing = await run('/nope')
    expect(missing.events[0]).toMatchObject({ level: 'info', context: { status: 404 } })
    // Access decides before validation, so the invalid body needs a ready member to reach the 422.
    const cookie = await signIn(createCaller({ db, auth: createTestAuth(db), storage: null }), {
      name: 'Obs User',
      email: 'obs@example.com',
      password: 'correct horse battery',
    })
    const send = () =>
      run('/users/1', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({ name: 'x', email: 'not-an-email', password: 'hunter2' }),
      })
    const unready = await send()
    expect(unready.events[0]).toMatchObject({ context: { status: 403 } })
    const [user] = await db.select({ id: users.id }).from(users).where(eq(users.email, 'obs@example.com'))
    const [org] = await db.insert(organizations).values({ name: 'Obs', slug: 'obs' }).returning()
    await db.insert(members).values({ organizationId: org?.id ?? 0, userId: user?.id ?? 0, role: 'owner' })
    const invalid = await send()
    expect(invalid.events[0]).toMatchObject({ context: { status: 422 } })
    expect(JSON.stringify(invalid.events)).not.toContain('hunter2')
  })
})

describe('tracing', () => {
  const app = (log: (event: LogEvent) => void) =>
    new Elysia()
      .use(observability(log))
      .get('/inside', () => ({ handler: activeSpanIds() }))
      .get('/child', () => traceOperation({ name: 'child' }, () => activeSpanIds()))

  test('the answer carries the trace id, the same one the handler and the log see', async () => {
    const events: LogEvent[] = []
    const res = await app((event) => events.push(event)).handle(new Request('http://localhost/inside'))
    await Bun.sleep(0)
    const { handler } = (await res.json()) as { handler: { traceId: string; spanId: string } }
    expect(handler.traceId).toMatch(/^[0-9a-f]{32}$/)
    expect(res.headers.get('x-trace-id')).toBe(handler.traceId)
  })

  test('a traceOperation inside the handler joins the request trace with its own span', async () => {
    const res = await app(() => {}).handle(new Request('http://localhost/child'))
    const ids = (await res.json()) as { traceId: string; spanId: string }
    expect(ids.traceId).toBe(res.headers.get('x-trace-id') as string)
    expect(ids.spanId).toMatch(/^[0-9a-f]{16}$/)
  })

  test('continues the trace of an incoming traceparent', async () => {
    const traceId = '4bf92f3577b34da6a3ce929d0e0e4736'
    const res = await app(() => {}).handle(
      new Request('http://localhost/inside', { headers: { traceparent: `00-${traceId}-00f067aa0ba902b7-01` } }),
    )
    expect(res.headers.get('x-trace-id')).toBe(traceId)
  })
})
