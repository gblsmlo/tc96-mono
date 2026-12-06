import { afterEach, describe, expect, spyOn, test } from 'bun:test'
import { createApiClient } from '../src/features/users/api/api-client'
import { UpstreamError } from '../src/server/upstream'
import { inRequest, visitorRequest } from './start-request'

// The api client forwards the visitor's cookie: every users route of the api requires a session. API_URL comes from
// .env.test; the network is a spy on fetch.

afterEach(() => {
  ;(globalThis.fetch as unknown as { mockRestore?: () => void }).mockRestore?.()
})

const emptyPage = () => Response.json({ items: [], total: 0, hasMore: false })
// A fetch double for spyOn: Bun's `typeof fetch` also carries `preconnect`, which a test double does not need.
const answer = (response: () => Response) => (async () => response()) as unknown as typeof fetch

/** The URL and headers of the one call the spy saw. */
const sentBy = (fetch: ReturnType<typeof spyOn<typeof globalThis, 'fetch'>>) => {
  expect(fetch).toHaveBeenCalledTimes(1)
  const [input, init] = fetch.mock.calls[0] ?? []
  const request = input instanceof Request ? input : new Request(String(input), init)
  return { url: request.url, headers: new Headers(init?.headers ?? request.headers) }
}

describe('createApiClient', () => {
  test('by default, forwards the cookie of the request being served to API_URL', async () => {
    const fetch = spyOn(globalThis, 'fetch').mockImplementation(answer(emptyPage))

    await inRequest(visitorRequest('better-auth.session_token=abc'), () =>
      createApiClient().users.get({ query: { limit: 20, offset: 0 } }),
    )

    const { url, headers } = sentBy(fetch)
    expect(url).toBe('http://api.test:3001/users?limit=20&offset=0')
    expect(headers.get('cookie')).toBe('better-auth.session_token=abc')
  })

  test('by default, sends no cookie for a visitor without one', async () => {
    const fetch = spyOn(globalThis, 'fetch').mockImplementation(answer(emptyPage))

    await inRequest(visitorRequest(), () => createApiClient().users.get({ query: { limit: 20, offset: 0 } }))

    expect(sentBy(fetch).headers.has('cookie')).toBe(false)
  })

  test('sends the cookie it is given', async () => {
    const fetch = spyOn(globalThis, 'fetch').mockImplementation(answer(emptyPage))

    await createApiClient('better-auth.session_token=xyz').users.get({ query: { limit: 20, offset: 0 } })

    expect(sentBy(fetch).headers.get('cookie')).toBe('better-auth.session_token=xyz')
  })

  test('puts a timeout signal on every call to the api', async () => {
    const fetch = spyOn(globalThis, 'fetch').mockImplementation(answer(emptyPage))

    await createApiClient('better-auth.session_token=xyz').users.get({ query: { limit: 20, offset: 0 } })

    const [, init] = fetch.mock.calls[0] ?? []
    expect(init?.signal).toBeInstanceOf(AbortSignal)
  })

  test('answers a 503 carrying the UpstreamError when the api cannot be reached', async () => {
    spyOn(globalThis, 'fetch').mockImplementation((async () => {
      throw new TypeError('fetch failed')
    }) as unknown as typeof fetch)

    // Eden catches the fetcher's rejection and hands it back as the error of a 503, which every caller throws.
    const { data, error } = await createApiClient('better-auth.session_token=xyz').users.get({
      query: { limit: 20, offset: 0 },
    })

    expect(data).toBeNull()
    expect(error?.status as number | undefined).toBe(503)
    expect(error?.value).toBeInstanceOf(UpstreamError)
  })
})
