import { describe, expect, mock, test } from 'bun:test'
import type { AuthFetch } from '@tc96/auth-actions'
import { UPSTREAM_TIMEOUT_MS, UpstreamError, upstreamFetch } from '../src/features/auth/api/upstream'

// The call to the api: a timeout, and its own failure told apart from any other error.

/** A fetch that never answers on its own: it rejects only when its signal aborts, as the real one does. */
const hanging = mock<AuthFetch>(
  (_input, init) =>
    new Promise((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(init.signal?.reason))
    }),
)

describe('upstreamFetch', () => {
  test('answers what the api answers, with a timeout signal on the call', async () => {
    const fetch = mock<AuthFetch>(async () => Response.json({ ok: true }))
    const response = await upstreamFetch(fetch)('http://api.test:3001/me', { headers: { cookie: 'c=1' } })

    expect(await response.json()).toEqual({ ok: true })
    const [, init] = fetch.mock.calls[0] ?? []
    expect(init?.signal).toBeInstanceOf(AbortSignal)
    expect(new Headers(init?.headers).get('cookie')).toBe('c=1')
    expect(UPSTREAM_TIMEOUT_MS).toBe(10_000)
  })

  test('past the timeout, rejects with an UpstreamError that says it timed out', async () => {
    const failure = await upstreamFetch(hanging, 20)('http://api.test:3001/me').catch((error: unknown) => error)

    expect(failure).toBeInstanceOf(UpstreamError)
    expect((failure as UpstreamError).timedOut).toBe(true)
  })

  test('an api that cannot be reached rejects with an UpstreamError that did not time out', async () => {
    const refused = mock<AuthFetch>(async () => {
      throw new TypeError('Unable to connect')
    })
    const failure = await upstreamFetch(refused)('http://api.test:3001/me').catch((error: unknown) => error)

    expect(failure).toBeInstanceOf(UpstreamError)
    expect((failure as UpstreamError).timedOut).toBe(false)
    expect((failure as UpstreamError).cause).toBeInstanceOf(TypeError)
  })
})
