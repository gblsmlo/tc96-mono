import { describe, expect, mock, test } from 'bun:test'
import type { AuthFetch } from '@tc96/auth-actions'
import { signOutAndLeave } from '../src/features/auth'
import { UpstreamError } from '../src/features/auth/api/upstream'
import { signOutOnApi } from '../src/features/auth/api/sign-out'

// Sign-out from the admin: the browser calls the admin's server function, whose server ends the session on the api and
// relays the cleared cookies. That the api ends the session on this request is proven in apps/api/test/auth.test.ts.
// API_URL comes from .env.test.

const signInUrl = 'http://web.test:3000/sign-in'

const visitor = () =>
  new Request('http://admin.test:4000/_serverFn/sign-out', {
    method: 'POST',
    headers: {
      cookie: 'better-auth.session_token=abc',
      origin: 'http://admin.test:4000',
      'content-type': 'application/json',
      'user-agent': 'test-browser',
    },
  })

const cleared = () => {
  const headers = new Headers()
  headers.append('set-cookie', 'better-auth.session_token=; Max-Age=0; Path=/')
  headers.append('set-cookie', 'better-auth.session_data=; Max-Age=0; Path=/')
  return new Response(JSON.stringify({ success: true }), { status: 200, headers })
}

describe('signOutOnApi', () => {
  test("posts to the api's sign-out with the visitor's cookie and own Origin, and an empty body", async () => {
    const fetch = mock<AuthFetch>(async () => cleared())

    await signOutOnApi(visitor(), { fetch })

    expect(fetch).toHaveBeenCalledTimes(1)
    const [input, init] = fetch.mock.calls[0] ?? []
    expect(String(input)).toBe('http://api.test:3001/api/auth/sign-out')
    expect(init?.method).toBe('POST')
    expect((init?.body as ArrayBuffer).byteLength).toBe(0)
    const headers = new Headers(init?.headers)
    expect(headers.get('cookie')).toBe('better-auth.session_token=abc')
    expect(headers.get('origin')).toBe('http://admin.test:4000')
    expect(headers.get('user-agent')).toBe('test-browser')
    expect(headers.has('content-type')).toBe(false)
  })

  test('answers every Set-Cookie of the api, to clear the session on the browser', async () => {
    const fetch = mock<AuthFetch>(async () => cleared())

    expect(await signOutOnApi(visitor(), { fetch })).toEqual([
      'better-auth.session_token=; Max-Age=0; Path=/',
      'better-auth.session_data=; Max-Age=0; Path=/',
    ])
  })

  test('a refusal of the api throws: the session is still there', async () => {
    const fetch = mock<AuthFetch>(async () => new Response('nope', { status: 403 }))

    await expect(signOutOnApi(visitor(), { fetch })).rejects.toThrow('signOutOnApi: sign-out failed with 403')
  })

  test('an api that cannot be reached throws an UpstreamError', async () => {
    const fetch = mock<AuthFetch>(async () => {
      throw new TypeError('fetch failed')
    })

    await expect(signOutOnApi(visitor(), { fetch })).rejects.toBeInstanceOf(UpstreamError)
  })
})

describe('signOutAndLeave', () => {
  test('signs out through the server, then leaves for the sign-in URL', async () => {
    const calls: string[] = []
    const signOut = mock(async () => void calls.push('signOut'))
    const leave = mock((url: string) => void calls.push(`leave ${url}`))

    await signOutAndLeave(signInUrl, { signOut, leave })

    expect(calls).toEqual(['signOut', `leave ${signInUrl}`])
  })

  test('a failed sign-out throws and stays', async () => {
    const signOut = mock(async () => {
      throw new Error('signOutOnApi: sign-out failed with 500')
    })
    const leave = mock((_url: string) => {})

    await expect(signOutAndLeave(signInUrl, { signOut, leave })).rejects.toThrow('sign-out failed with 500')
    expect(leave).not.toHaveBeenCalled()
  })
})
