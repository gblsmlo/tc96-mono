import { describe, expect, mock, test } from 'bun:test'
import { createEnv } from '@tc96/env'
import { isRedirect } from '@tanstack/react-router'
import type { AuthFetch } from '@tc96/auth-actions'
import type { User } from '@tc96/users/contract'
import { requireSession, sessionInput } from '../src/features/auth'
import { absoluteReturnTo } from '../src/features/auth/lib/return-to.server'
import { readSession } from '../src/features/auth/functions/auth.server'
import { serverEnvShape } from '../src/server/env'

// The guard of `_authed`: the session read on the server (`readSession`, with a fake fetch in place of the api) and
// the pure decision on it (`requireSession`). API_URL, WEB_URL and ADMIN_URL come from .env.test.

const ADMIN = 'http://admin.test:4000'
const ada = { id: 1, name: 'Ada Lovelace', email: 'ada@example.com' } as User
const path = '/users?limit=20&offset=0'
// The sign-in never carries the page asked for: the admin keeps it in its return-to cookie.
const signInUrl = 'http://web.test:3000/sign-in'

const answering = (response: Response) => mock<AuthFetch>(async () => response)
const visitor = (headers: Record<string, string> = {}) => new Request(`${ADMIN}${path}`, { headers })

describe('readSession', () => {
  test('200: the user, read from the api GET /me with the visitor cookie', async () => {
    const fetch = answering(Response.json(ada))
    const session = await readSession(visitor({ cookie: 'better-auth.session_token=abc' }), path, { fetch })

    expect(session).toEqual({ user: ada, signInUrl })
    const [input, init] = fetch.mock.calls[0] ?? []
    expect(String(input)).toBe('http://api.test:3001/me')
    expect(new Headers(init?.headers).get('cookie')).toBe('better-auth.session_token=abc')
    // The call has a timeout: a slow api fails the read (error boundary) instead of holding the page.
    expect(init?.signal).toBeInstanceOf(AbortSignal)
  })

  test('401: no user, the plain sign-in URL, and the page asked for as returnTo', async () => {
    const fetch = answering(Response.json({ title: 'Unauthorized', status: 401 }, { status: 401 }))
    expect(await readSession(visitor(), path, { fetch })).toEqual({
      user: null,
      signInUrl,
      returnTo: `${ADMIN}${path}`,
    })
  })

  test('500: throws, for the error boundary, and never becomes a redirect', async () => {
    const fetch = answering(new Response('boom', { status: 500 }))
    const failure = await readSession(visitor({ cookie: 'c=1' }), path, { fetch }).catch((error: unknown) => error)
    expect(failure).toBeInstanceOf(Error)
    expect(isRedirect(failure)).toBe(false)
  })

  test('keeps the page on ADMIN_URL whatever Host or X-Forwarded-* the request carries', async () => {
    const spoofed: Record<string, string>[] = [
      { host: 'evil.example' },
      { 'x-forwarded-host': 'evil.example', 'x-forwarded-proto': 'http' },
      { host: 'internal:4000', 'x-forwarded-host': 'evil.example', 'x-forwarded-proto': 'https' },
    ]
    for (const headers of spoofed) {
      const fetch = answering(Response.json({ title: 'Unauthorized', status: 401 }, { status: 401 }))
      expect((await readSession(visitor(headers), path, { fetch })).returnTo).toBe(`${ADMIN}${path}`)
    }
  })
})

describe('requireSession', () => {
  test('without a user, throws a redirect to the sign-in URL', () => {
    let thrown: unknown
    try {
      requireSession({ user: null, signInUrl })
    } catch (error) {
      thrown = error
    }
    expect(isRedirect(thrown)).toBe(true)
    if (!isRedirect(thrown)) throw new Error('expected a redirect')
    expect(thrown.options.href).toBe(signInUrl)
  })

  test('with a user, answers the route context with it', () => {
    expect(requireSession({ user: ada, signInUrl })).toEqual({ user: ada, signInUrl })
  })

  test('a user with no role and no organization enters: the guard asks the session for nothing else', async () => {
    // GET /me answers the users row only: no role, no membership, no active organization.
    const fetch = answering(Response.json(ada))
    const session = await readSession(visitor({ cookie: 'better-auth.session_token=abc' }), path, { fetch })

    expect(requireSession(session)).toEqual({ user: ada, signInUrl })
  })
})

describe('returnTo', () => {
  test('is a path on the admin, made absolute on ADMIN_URL', () => {
    expect(sessionInput.safeParse({ returnTo: 'https://evil.example/' }).success).toBe(false)
    expect(sessionInput.safeParse({ returnTo: path }).success).toBe(true)
    expect(absoluteReturnTo(path, ADMIN)).toBe(`${ADMIN}${path}`)
    expect(absoluteReturnTo('/users/1#top', `${ADMIN}/some/path`)).toBe(`${ADMIN}/users/1#top`)
  })

  test('a path another host could be read from falls back to the admin home', () => {
    const paths = [
      '//evil.example/x',
      '/\\evil.example/x',
      '/\t/evil.example/x',
      '/\n/evil.example/x',
      '/..//evil.example/x',
      '/./..//evil.example',
      '/%2F%2Fevil.example/x',
      '/%2f/evil.example',
      '/%5Cevil.example',
      '/%E0%A4%A',
      'evil.example',
      '/%2e%2e%2f%2fevil.example',
      '/%252F%252Fevil.example',
      '/%25252F%25252Fevil.example',
      '/%255Cevil.example',
      '/%2509/evil.example',
      `/${'a'.repeat(2048)}`,
    ]
    for (const returnTo of paths)
      expect({ returnTo, url: absoluteReturnTo(returnTo, ADMIN) }).toEqual({ returnTo, url: `${ADMIN}/` })
  })

  test('keeps an encoded path that stays on the admin as it was asked', () => {
    expect(absoluteReturnTo('/users?q=a%20b&next=%2Fusers', ADMIN)).toBe(`${ADMIN}/users?q=a%20b&next=%2Fusers`)
    expect(absoluteReturnTo(`/${'a'.repeat(2047)}`, ADMIN)).toBe(`${ADMIN}/${'a'.repeat(2047)}`)
  })

  test('a dot segment that stays on the admin is normalised, never left as //', () => {
    const url = new URL(absoluteReturnTo('/users/../users/1', ADMIN))
    expect(url.href).toBe(`${ADMIN}/users/1`)
    expect(url.pathname.startsWith('//')).toBe(false)
  })
})

describe('serverEnv', () => {
  const valid = {
    API_URL: 'http://api:3001',
    WEB_URL: 'https://web.example.com',
    ADMIN_URL: 'https://admin.example.com',
    RETURN_TO_COOKIE_NAME: 'acme_return_to',
  }

  test('takes http(s) URLs and a cookie-name token', () => {
    expect(createEnv(serverEnvShape, valid)).toEqual(valid)
  })

  test('refuses any other scheme: `foo:bar` has the origin "null"', () => {
    for (const key of ['API_URL', 'WEB_URL', 'ADMIN_URL'] as const)
      for (const value of ['foo:bar', 'javascript:alert(1)', 'ftp://example.com'])
        expect(() => createEnv(serverEnvShape, { ...valid, [key]: value })).toThrow(key)
  })

  test('requires RETURN_TO_COOKIE_NAME, a token a cookie header can carry', () => {
    const { RETURN_TO_COOKIE_NAME: _, ...withoutName } = valid
    expect(() => createEnv(serverEnvShape, withoutName)).toThrow('RETURN_TO_COOKIE_NAME')
    for (const value of ['', 'a b', 'a;b', 'a=b', 'ação', 'x'.repeat(65)])
      expect(() => createEnv(serverEnvShape, { ...valid, RETURN_TO_COOKIE_NAME: value })).toThrow(
        'RETURN_TO_COOKIE_NAME',
      )
  })
})
