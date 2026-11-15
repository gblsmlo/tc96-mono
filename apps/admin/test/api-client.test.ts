import { afterEach, describe, expect, spyOn, test } from 'bun:test'

// The api client forwards the visitor's cookie: every users route of the api requires a session. API_URL comes from
// .env.test; the network is a spy on fetch. A query string keeps this import clear of the module mock of
// test/users.test.ts, which replaces this same module for the whole run.
const realModule = '../src/features/users/api/api-client?real'
const { createApiClient } = (await import(realModule)) as typeof import('../src/features/users/api/api-client')

afterEach(() => {
  ;(globalThis.fetch as unknown as { mockRestore?: () => void }).mockRestore?.()
})

describe('createApiClient', () => {
  test('calls API_URL with the cookie it is given', async () => {
    const fetch = spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ items: [], total: 0, hasMore: false }))

    await createApiClient('better-auth.session_token=abc').users.get({ query: { limit: 20, offset: 0 } })

    expect(fetch).toHaveBeenCalledTimes(1)
    const [input, init] = fetch.mock.calls[0] ?? []
    const request = input instanceof Request ? input : new Request(String(input), init)
    expect(request.url).toBe('http://api.test:3001/users?limit=20&offset=0')
    expect(new Headers(init?.headers ?? request.headers).get('cookie')).toBe('better-auth.session_token=abc')
  })

  test('sends no cookie header for an empty cookie', async () => {
    const fetch = spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ items: [], total: 0, hasMore: false }))

    await createApiClient('').users.get({ query: { limit: 20, offset: 0 } })

    const [input, init] = fetch.mock.calls[0] ?? []
    const request = input instanceof Request ? input : new Request(String(input), init)
    expect(new Headers(init?.headers ?? request.headers).has('cookie')).toBe(false)
  })
})
