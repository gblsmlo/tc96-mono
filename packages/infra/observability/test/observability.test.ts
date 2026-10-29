import { describe, expect, mock, test } from 'bun:test'
import { sanitize } from '../src/redact'

describe('sanitize', () => {
  test('redacts sensitive keys, keeps readable ones', () => {
    expect(sanitize({ password: 'x', apiKey: 'x', sessionToken: 'x', sessionId: 's1', keyword: 'k' })).toEqual({
      password: '[redacted]',
      apiKey: '[redacted]',
      sessionToken: '[redacted]',
      sessionId: 's1',
      keyword: 'k',
    })
  })

  test('serialises Date, Map, Set, bigint and Error', () => {
    const out = sanitize({
      at: new Date(0),
      map: new Map([['a', 1]]),
      set: new Set([1]),
      big: 10n,
      err: new Error('boom'),
    }) as {
      at: string
      map: unknown
      set: unknown
      big: string
      err: { name: string; message: string; stack?: string }
    }
    expect(out.at).toBe('1970-01-01T00:00:00.000Z')
    expect(out.map).toEqual({ a: 1 })
    expect(out.set).toEqual([1])
    expect(out.big).toBe('10')
    expect(out.err).toMatchObject({ name: 'Error', message: 'boom' })
    expect(out.err.stack).toBeString()
  })

  test('truncates past the depth limit', () => {
    expect(sanitize({ a: { b: { c: { d: { e: { f: 1 } } } } } })).toEqual({
      a: { b: { c: { d: { e: '[truncated]' } } } },
    })
  })
})

describe('@tc96/observability package surface', () => {
  test('no import starts Pino; initLogging does, once, and nothing is logged before it', async () => {
    let initializations = 0
    const calls: Array<{ level: string; message: string; payload: unknown }> = []
    const make = (level: string) => (payload: unknown, message: string) => calls.push({ level, message, payload })
    await mock.module('pino', () => ({
      default: () => {
        initializations += 1
        return { debug: make('debug'), info: make('info'), warn: make('warn'), error: make('error') }
      },
    }))

    const root = await import('../src/index')
    expect(initializations).toBe(0)
    expect(root.createObservabilityContext).toBeFunction()
    expect('logEvent' in root).toBe(false)

    const runtime = await import('../src/runtime')
    expect(initializations).toBe(0)
    runtime.logEvent({ level: 'info', message: 'before.init' })
    runtime.initLogging({ level: 'info' })
    runtime.initLogging({ level: 'debug' })
    expect(initializations).toBe(1)

    runtime.logEvent({ level: 'info', message: 'safe.event', context: { password: 'x', visible: 'v' } })
    runtime.auditEvent({ action: 'read', actorType: 'system' })
    await runtime.traceOperation({ name: 'surface.test' }, async () => 'result')
    const failure = await runtime
      .traceOperation({ name: 'fails' }, () => {
        throw new Error('boom')
      })
      .catch((error: Error) => error)
    expect(failure.message).toBe('boom')

    expect(calls[0]).toEqual({
      level: 'info',
      message: 'safe.event',
      payload: { context: { password: '[redacted]', visible: 'v' } },
    })
    expect(calls.map((c) => c.message)).toEqual([
      'safe.event',
      'audit.event',
      'trace.start',
      'trace.end',
      'trace.start',
      'trace.error',
    ])
  })

  test('the http context reuses x-request-id and names the route', async () => {
    const { createHttpContext } = await import('../src/index')
    const ctx = createHttpContext(new Request('http://x/users?a=1', { headers: { 'x-request-id': ' abc ' } }))
    expect(ctx).toEqual({ requestId: 'abc', route: 'GET /users' })
    expect(createHttpContext(new Request('http://x/')).requestId).toBeString()
  })
})
