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
  test('no import starts Pino; createLogger does, with the level the app passes', async () => {
    let initializations = 0
    const levels: unknown[] = []
    const calls: Array<{ level: string; message: string; payload: unknown }> = []
    const make = (level: string) => (payload: unknown, message: string) => calls.push({ level, message, payload })
    await mock.module('pino', () => ({
      default: (options: { level: unknown }) => {
        initializations += 1
        levels.push(options.level)
        return { debug: make('debug'), info: make('info'), warn: make('warn'), error: make('error') }
      },
    }))

    const root = await import('../src/index')
    expect(root.createObservabilityContext).toBeFunction()
    expect('createLogger' in root).toBe(false)

    const runtime = await import('../src/runtime')
    expect(initializations).toBe(0)

    const log = runtime.createLogger({ level: 'warn' })
    expect(initializations).toBe(1)
    expect(levels).toEqual(['warn'])

    log({ level: 'info', message: 'safe.event', context: { password: 'x', visible: 'v' } })
    runtime.auditEvent(log, { action: 'read', actorType: 'system' })
    await runtime.traceOperation(log, { name: 'surface.test' }, async () => 'result')
    const failure = await runtime
      .traceOperation(log, { name: 'fails' }, () => {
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
  test.each([
    ['/api/auth/reset-password/AbC123xyz', '/api/auth/reset-password/[redacted]'],
    ['/api/auth/reset-password/AbC123xyz/', '/api/auth/reset-password/[redacted]'],
    ['/api/auth/Reset-Password/AbC', '/api/auth/Reset-Password/[redacted]'],
    ['/api/auth/reset%2Dpassword/AbC', '/api/auth/reset-password/[redacted]'],
    ['/api/auth/verify-email/tok', '/api/auth/verify-email/[redacted]'],
    ['/api/auth/magic-link/tok', '/api/auth/magic-link/[redacted]'],
    // Malformed variants: they 404, but a mangled or stolen token must not reach the traces either.
    ['/api/auth/reset-password//AbC123xyz', '/api/auth/reset-password/[redacted]'],
    ['/api/auth/reset-password%2FAbC123xyz', '/api/auth/reset-password/[redacted]'],
    ['/api/auth/reset-password%252FAbC123xyz', '/api/auth/reset-password/[redacted]'],
    ['/api/auth/reset-password;x=1/AbC123xyz', '/api/auth/reset-password/[redacted]'],
    ['/api/auth/reset-password\\AbC123xyz', '/api/auth/reset-password/[redacted]'],
    ['/api/auth/reset-password%ZZ/AbC123xyz', '/api/auth/reset-password/[redacted]'],
  ])('redacts everything after a secret-bearing segment: %p', async (path, expected) => {
    const { redactPath } = await import('../src/redact')
    expect(redactPath(path)).toBe(expected)
    expect(redactPath(path)).not.toContain('AbC')
  })

  test.each([
    '/api/auth/reset-password',
    '/api/auth/reset-password/',
    '/api/auth/verify-email',
    '/api/auth/request-password-reset',
    '/api/auth/reset-passwords/x',
    '/users/12',
    '/',
  ])('leaves %p as it is', async (path) => {
    const { redactPath } = await import('../src/redact')
    expect(redactPath(path)).toBe(path)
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
