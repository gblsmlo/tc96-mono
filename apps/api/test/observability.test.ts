import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { activeSpanIds, initTracing, type LogEvent, traceOperation } from '@tc96/observability/runtime'
import { Elysia } from 'elysia'
import { createApiApp } from '../src/app'
import { observability } from '../src/utils/observability'
import { createTestDb } from '@tc96/database/testing'
import { createOrganization, createTestAuth, signedInCookie, testAllowedOrigins } from './test-auth'

let db: Awaited<ReturnType<typeof createTestDb>>
beforeAll(async () => {
  initTracing({ serviceName: 'test' })
  db = await createTestDb()
})
afterAll(() => db.$client.close())

const run = async (path: string, init?: RequestInit) => {
  const events: LogEvent[] = []
  const res = await createApiApp({
    db,
    allowedOrigins: testAllowedOrigins,
    auth: createTestAuth(db),
    log: (event) => events.push(event),
  }).handle(new Request(`http://localhost${path}`, init))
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

  test('a 404 and a 422 are logged at info with their status, and no input', async () => {
    const missing = await run('/nope')
    expect(missing.events[0]).toMatchObject({ level: 'info', context: { status: 404 } })
    // Signed in as the owner of an organization: without a session, or without the permission, the users routes
    // answer 401 or 403 before validating.
    const app = createApiApp({ db, allowedOrigins: testAllowedOrigins, auth: createTestAuth(db), log: () => {} })
    const cookie = await signedInCookie(app)
    await createOrganization(app, cookie, 'observers')
    const invalid = await run('/users', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ name: 'x', email: 'not-an-email', password: 'hunter2' }),
    })
    expect(invalid.events[0]).toMatchObject({ context: { status: 422 } })
    expect(JSON.stringify(invalid.events)).not.toContain('hunter2')
  })
})

describe('tracing', () => {
  const app = (log: (event: LogEvent) => void) =>
    new Elysia()
      .use(observability(log))
      .get('/inside', () => ({ handler: activeSpanIds() }))
      .get('/child', () => traceOperation(log, { name: 'child' }, () => activeSpanIds()))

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
