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
  test('the root import is pure; Pino starts only through runtime', async () => {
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

describe('redactPath', () => {
  test('redacts the segment after a secret-bearing one, and nothing else', async () => {
    const { redactPath } = await import('../src/redact')
    expect(redactPath('/api/auth/reset-password/AbC123xyz')).toBe('/api/auth/reset-password/[redacted]')
    expect(redactPath('/api/auth/reset-password/AbC123xyz/')).toBe('/api/auth/reset-password/[redacted]/')
    expect(redactPath('/api/auth/Reset-Password/AbC')).toBe('/api/auth/Reset-Password/[redacted]')
    expect(redactPath('/api/auth/reset%2Dpassword/AbC')).toBe('/api/auth/reset%2Dpassword/[redacted]')
    expect(redactPath('/api/auth/verify-email/tok')).toBe('/api/auth/verify-email/[redacted]')
    expect(redactPath('/api/auth/reset-password')).toBe('/api/auth/reset-password')
    expect(redactPath('/api/auth/verify-email')).toBe('/api/auth/verify-email')
    expect(redactPath('/users/12')).toBe('/users/12')
    expect(redactPath('/')).toBe('/')
  })

  test('the http context and the request span carry the redacted path', async () => {
    const { createHttpContext } = await import('../src/index')
    const { initTracing, startRequestSpan, endRequestSpan } = await import('../src/otel')
    const request = new Request('http://x/api/auth/reset-password/s3cr3t-token?callbackURL=%2F')
    expect(createHttpContext(request).route).toBe('GET /api/auth/reset-password/[redacted]')

    initTracing({ serviceName: 'redact-test' })
    const started = startRequestSpan(request)
    const span = started.span as unknown as { name: string; attributes: Record<string, unknown> }
    expect(span.name).toBe('GET /api/auth/reset-password/[redacted]')
    expect(span.attributes['url.path']).toBe('/api/auth/reset-password/[redacted]')
    expect(JSON.stringify({ name: span.name, attributes: span.attributes })).not.toContain('s3cr3t')
    endRequestSpan(started, 302)
  })
})
