import { describe, expect, mock, test } from 'bun:test'
import type { AuthFetch } from '../src/auth-client'
import { fetchSessionUser } from '../src/fetch-session-user'

const API = 'http://api.internal:3001'
type User = { id: number; email: string }

const answering = (response: Response) => mock<AuthFetch>(async () => response)

describe('fetchSessionUser', () => {
  test('200 resolves to the user, read from GET /me with the cookie', async () => {
    const fetch = answering(Response.json({ id: 1, email: 'ana@example.com' }))

    const user = await fetchSessionUser<User>(API, 'better-auth.session_token=abc', { fetch })

    expect(user).toEqual({ id: 1, email: 'ana@example.com' })
    expect(fetch).toHaveBeenCalledTimes(1)
    const [input, init] = fetch.mock.calls[0] ?? []
    expect(String(input)).toBe('http://api.internal:3001/me')
    expect(new Headers(init?.headers).get('cookie')).toBe('better-auth.session_token=abc')
  })

  test('401 resolves to null', async () => {
    const fetch = answering(Response.json({ title: 'Unauthorized', status: 401 }, { status: 401 }))

    expect(await fetchSessionUser<User>(API, undefined, { fetch })).toBeNull()
    const [, init] = fetch.mock.calls[0] ?? []
    expect(new Headers(init?.headers).has('cookie')).toBe(false)
  })

  test('any other failed status throws with the status', async () => {
    const fetch = answering(new Response('boom', { status: 500 }))

    await expect(fetchSessionUser<User>(API, 'c=1', { fetch })).rejects.toThrow(
      'fetchSessionUser: GET /me failed with 500',
    )
  })

  test('reads another path when given', async () => {
    const fetch = answering(Response.json({ id: 2, email: 'bia@example.com' }))

    await fetchSessionUser<User>(API, 'c=1', { path: '/v1/me', fetch })

    expect(String(fetch.mock.calls[0]?.[0])).toBe('http://api.internal:3001/v1/me')
  })

  describe('onSetCookie', () => {
    const renewing = (status: number, ...cookies: string[]) => {
      const headers = new Headers({ 'content-type': 'application/json' })
      for (const cookie of cookies) headers.append('set-cookie', cookie)
      return answering(new Response(JSON.stringify({ id: 1, email: 'ana@example.com' }), { status, headers }))
    }

    test.each([200, 401])("receives every Set-Cookie of the api's answer on a %d", async (status) => {
      const fetch = renewing(
        status,
        'better-auth.session_token=abc.sig; Max-Age=2592000; Path=/; HttpOnly; SameSite=Lax',
        'better-auth.session_data=; Max-Age=0; Path=/',
      )
      const onSetCookie = mock<(cookies: string[]) => void>()

      await fetchSessionUser<User>(API, 'better-auth.session_token=abc', { fetch, onSetCookie })

      expect(onSetCookie.mock.calls).toEqual([
        [
          [
            'better-auth.session_token=abc.sig; Max-Age=2592000; Path=/; HttpOnly; SameSite=Lax',
            'better-auth.session_data=; Max-Age=0; Path=/',
          ],
        ],
      ])
    })

    test('is not called when the api answers no Set-Cookie', async () => {
      const onSetCookie = mock<(cookies: string[]) => void>()

      await fetchSessionUser<User>(API, 'c=1', { fetch: renewing(200), onSetCookie })

      expect(onSetCookie).not.toHaveBeenCalled()
    })
  })
})
