import { describe, expect, mock, test } from 'bun:test'
import { isRedirect } from '@tanstack/react-router'
import type { AuthFetch } from '@tc96/auth-actions'
import type { User } from '@tc96/users/contract'
import { absoluteReturnTo, readSession, requireSession, sessionInput } from '../src/features/auth'

// The guard of `_authed`: the session read on the server (`readSession`, with a fake fetch in place of the api) and
// the pure decision on it (`requireSession`). API_URL and WEB_URL come from .env.test.

const ada = { id: 1, name: 'Ada Lovelace', email: 'ada@example.com' } as User
const returnTo = 'http://admin.test:4000/users?limit=20&offset=0'
const signInUrl = `http://web.test:3000/sign-in?redirect=${encodeURIComponent(returnTo)}`

const answering = (response: Response) => mock<AuthFetch>(async () => response)

describe('readSession', () => {
  test('200: the user, read from the api GET /me with the visitor cookie', async () => {
    const fetch = answering(Response.json(ada))
    const session = await readSession({ returnTo, cookie: 'better-auth.session_token=abc' }, { fetch })

    expect(session).toEqual({ user: ada, signInUrl })
    const [input, init] = fetch.mock.calls[0] ?? []
    expect(String(input)).toBe('http://api.test:3001/me')
    expect(new Headers(init?.headers).get('cookie')).toBe('better-auth.session_token=abc')
  })

  test('401: no user, and the sign-in URL comes back to the page asked for', async () => {
    const fetch = answering(Response.json({ title: 'Unauthorized', status: 401 }, { status: 401 }))
    expect(await readSession({ returnTo, cookie: undefined }, { fetch })).toEqual({ user: null, signInUrl })
  })

  test('500: throws, for the error boundary, and never becomes a redirect', async () => {
    const fetch = answering(new Response('boom', { status: 500 }))
    const failure = await readSession({ returnTo, cookie: 'c=1' }, { fetch }).catch((error: unknown) => error)
    expect(failure).toBeInstanceOf(Error)
    expect(isRedirect(failure)).toBe(false)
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
})

describe('returnTo', () => {
  test('is a path on the admin, made absolute on its origin', () => {
    expect(sessionInput.safeParse({ returnTo: 'https://evil.example/' }).success).toBe(false)
    expect(sessionInput.safeParse({ returnTo: '/users?limit=20' }).success).toBe(true)
    expect(absoluteReturnTo('/users?limit=20', 'http://admin.test:4000/_serverFn/abc')).toBe(
      'http://admin.test:4000/users?limit=20',
    )
  })

  test('a path that resolves to another host falls back to the admin home', () => {
    for (const path of ['//evil.example/x', '/\\evil.example/x', '/\t/evil.example/x'])
      expect(absoluteReturnTo(path, 'http://admin.test:4000/')).toBe('http://admin.test:4000/')
  })
})
