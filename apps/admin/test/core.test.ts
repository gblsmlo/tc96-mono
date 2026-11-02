import { describe, expect, test } from 'bun:test'
import { treaty } from '@elysia/eden'
import { Glob } from 'bun'
import {
  ApiProblemError,
  coreMessages,
  DEFAULT_STALE_TIME,
  problemMessage,
  type Settled,
  settle,
  shouldRetry,
  toProblem,
  unwrap,
} from '../src/features/core'
import { getRouter } from '../src/router'

const srcDir = `${import.meta.dir}/../src`

const problemBody = (status: number, extra: Record<string, unknown> = {}) => ({
  type: 'about:blank',
  title: 'English title from the api',
  status,
  ...extra,
})

describe('getRouter (I30)', () => {
  test('two calls hold different QueryClients, each with a 30 000 ms staleTime', () => {
    const a = getRouter().options.context.queryClient
    const b = getRouter().options.context.queryClient
    expect(a).not.toBe(b)
    expect(DEFAULT_STALE_TIME).toBe(30_000)
    expect(a.getDefaultOptions().queries?.staleTime).toBe(30_000)
    expect(b.getDefaultOptions().queries?.staleTime).toBe(30_000)
  })
})

describe('shouldRetry (I31)', () => {
  test.each([400, 404, 422, 499])('is false for %d', (status) => {
    expect(shouldRetry(0, { status, value: problemBody(status) })).toBe(false)
  })

  test.each([500, 503])('is true for %d', (status) => {
    expect(shouldRetry(0, { status, value: problemBody(status) })).toBe(true)
  })

  test('is true for a network error', () => {
    expect(shouldRetry(0, new TypeError('fetch failed'))).toBe(true)
  })

  test('stops after three failures', () => {
    expect(shouldRetry(3, new TypeError('fetch failed'))).toBe(false)
  })
})

describe('toProblem and problemMessage (I32)', () => {
  test('404 and 409 yield the Problem and a pt-BR message, never the title', () => {
    for (const status of [404, 409]) {
      const problem = toProblem({ status, value: problemBody(status) })
      expect(problem.status).toBe(status)
      const message = problemMessage(problem, coreMessages)
      expect(message).toBe(coreMessages.status[status as 404 | 409])
      expect(message).not.toContain('English title')
    }
  })

  test('422 keeps errors[].path and a field message wins over the status', () => {
    const problem = toProblem({
      status: 422,
      value: problemBody(422, { errors: [{ path: ['checklist', '0', 'title'], message: 'Too short' }] }),
    })
    expect(problem.errors?.[0]?.path).toEqual(['checklist', '0', 'title'])
    expect(problemMessage(problem, coreMessages)).toBe(coreMessages.status[422])
    expect(problemMessage(problem, { ...coreMessages, fields: { 'checklist.0.title': 'Informe um título.' } })).toBe(
      'Informe um título.',
    )
  })

  test('a problem code picks the code message', () => {
    const problem = toProblem({ status: 409, value: problemBody(409, { type: 'urn:tc96:problem:slug-taken' }) })
    expect(problemMessage(problem, { ...coreMessages, codes: { 'slug-taken': 'Esse endereço já existe.' } })).toBe(
      'Esse endereço já existe.',
    )
  })

  test('500 yields the 500 message and any 5xx falls back to it', () => {
    const problem = toProblem({ status: 500, value: problemBody(500) })
    expect(problem.status).toBe(500)
    expect(problemMessage(problem, coreMessages)).toBe(coreMessages.status[500])
    expect(problemMessage(toProblem({ status: 504, value: problemBody(504) }), coreMessages)).toBe(
      coreMessages.status[500],
    )
  })

  test('an error that is not an api answer reads as a 500', () => {
    expect(toProblem(new TypeError('fetch failed')).status).toBe(500)
  })
})

describe('a write answering 422 (I35)', () => {
  test('reaches the browser side with status and errors intact', async () => {
    const body = problemBody(422, { errors: [{ path: ['name'], message: 'Required' }] })
    const api = treaty('http://api.test', {
      fetcher: (async () =>
        new Response(JSON.stringify(body), {
          status: 422,
          headers: { 'content-type': 'application/problem+json' },
        })) as unknown as typeof fetch,
    })

    // The server function settles the Eden answer; what it returns crosses the wire as JSON.
    const settled = settle(
      await (api as unknown as { things: { post: (b: object) => Promise<never> } }).things.post({}),
    )
    const crossed = JSON.parse(JSON.stringify(settled)) as Settled<unknown>
    expect(crossed.ok).toBe(false)

    // The browser side throws it, with the problem on the error.
    let caught: unknown
    try {
      unwrap(crossed)
    } catch (error) {
      caught = error
    }
    expect(caught).toBeInstanceOf(ApiProblemError)
    const problem = toProblem(caught)
    expect(problem.status).toBe(422)
    expect(problem.errors).toEqual([{ path: ['name'], message: 'Required' }])
    expect(shouldRetry(0, caught)).toBe(false)
  })
})

describe('keys and inputs carry no workspace (I51)', () => {
  const FORBIDDEN = /\b(slug|organizationId|organization_id)\b/

  // A key factory is any `queryKey: [...]` and a server-function input is whatever `.validator(...)` takes.
  const scan = (source: string) => [
    ...[...source.matchAll(/queryKey:\s*(\[[^\]]*\])/g)].map((match) => match[1] ?? ''),
    ...[...source.matchAll(/\.validator\(([\s\S]*?)\)\s*\.handler/g)].map((match) => match[1] ?? ''),
  ]

  test('the scan sees a slug in a key and in a validator', () => {
    expect(scan('queryKey: ["tasks", slug]').some((part) => FORBIDDEN.test(part))).toBe(true)
    expect(scan('.validator(z.object({ organizationId: z.number() })).handler').some((p) => FORBIDDEN.test(p))).toBe(
      true,
    )
  })

  test('no feature has one', async () => {
    const files = await Array.fromAsync(new Glob('features/**/*.{ts,tsx}').scan(srcDir))
    expect(files.length).toBeGreaterThan(0)
    const offenders: string[] = []
    for (const file of files) {
      for (const part of scan(await Bun.file(`${srcDir}/${file}`).text())) {
        if (FORBIDDEN.test(part)) offenders.push(`${file}: ${part}`)
      }
    }
    expect(offenders).toEqual([])
  })
})
