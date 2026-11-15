import { afterEach, describe, expect, spyOn, test } from 'bun:test'
import { isEmailAvailable } from '../src/features/users/api/check-email-available'
import { forbiddenFrom, isForbidden } from '../src/features/users/api/forbidden'
import { getUser } from '../src/features/users/api/get-user'
import { listUsers } from '../src/features/users/api/list-users'
import { updateUser } from '../src/features/users/api/update-user'
import { inRequest, visitorRequest } from './start-request'

// The two server functions under test, run as the server runs them: inside a request of a signed-in visitor, with
// the real api client and the api answered by a spy on fetch. API_URL comes from .env.test.

const cookie = 'better-auth.session_token=abc'
// Bun's `typeof fetch` also carries `preconnect`, which a test double does not need.
const answering = (response: () => Response) =>
  spyOn(globalThis, 'fetch').mockImplementation((async () => response()) as unknown as typeof fetch)
const asVisitor = <T>(run: () => Promise<T>) => inRequest(visitorRequest(cookie), run)

afterEach(() => {
  ;(globalThis.fetch as unknown as { mockRestore?: () => void }).mockRestore?.()
})

const page = (items: Array<{ id: number; email: string }>) => () =>
  Response.json({ items, total: items.length, hasMore: false })

describe('isEmailAvailable', () => {
  test("is false when another user already has the email, read with the visitor's cookie", async () => {
    const fetch = answering(page([{ id: 2, email: 'grace@example.com' }]))
    expect(await asVisitor(() => isEmailAvailable({ email: 'grace@example.com', excludeId: 1 }))).toBe(false)
    const [, init] = fetch.mock.calls[0] ?? []
    expect(new Headers(init?.headers).get('cookie')).toBe(cookie)
  })

  test("is true for the user's own current email", async () => {
    answering(page([{ id: 1, email: 'ada@example.com' }]))
    expect(await asVisitor(() => isEmailAvailable({ email: 'ada@example.com', excludeId: 1 }))).toBe(true)
  })

  test('is true when nobody has the email', async () => {
    answering(page([]))
    expect(await asVisitor(() => isEmailAvailable({ email: 'new@example.com', excludeId: 1 }))).toBe(true)
  })

  test('is true, the neutral result, on a 403: the field never throws, and the save decides', async () => {
    answering(forbidden('missing-permission', 'Missing permission user:list'))
    expect(await asVisitor(() => isEmailAvailable({ email: 'ada@example.com', excludeId: 1 }))).toBe(true)
  })

  test('compares case-insensitively', async () => {
    answering(page([{ id: 2, email: 'ADA@EXAMPLE.COM' }]))
    expect(await asVisitor(() => isEmailAvailable({ email: 'ada@example.com', excludeId: 1 }))).toBe(false)
  })
})

// The api's 403 Problem Details (`forbiddenProblem` of @tc96/auth-api, AUTHZ-01): `reason` decides, never `detail`.
const forbidden = (reason: string, detail: string) => () =>
  Response.json({ type: 'about:blank', title: 'Forbidden', status: 403, reason, detail }, { status: 403 })
const failing = () =>
  Response.json({ type: 'about:blank', title: 'Internal server error', status: 500 }, { status: 500 })

describe('listUsers', () => {
  test('returns the page', async () => {
    answering(page([{ id: 1, email: 'ada@example.com' }]))
    expect(await asVisitor(() => listUsers({ limit: 20, offset: 0 }))).toMatchObject({ total: 1 })
  })

  test('returns the forbidden state on a 403, without throwing, with its reason', async () => {
    answering(forbidden('no-organization', 'No active organization'))
    expect(await asVisitor(() => listUsers({ limit: 20, offset: 0 }))).toEqual({
      forbidden: true,
      reason: 'no-organization',
    })
    answering(forbidden('missing-permission', 'Missing permission user:list'))
    const refused = await asVisitor(() => listUsers({ limit: 20, offset: 0 }))
    expect(refused).toEqual({ forbidden: true, reason: 'missing-permission' })
    expect(isForbidden(refused)).toBe(true)
  })

  test('throws any other error', async () => {
    answering(failing)
    const failure = await asVisitor(() => listUsers({ limit: 20, offset: 0 })).catch(
      (error: { status: number }) => error,
    )
    expect(failure).toMatchObject({ status: 500 })
  })
})

describe('getUser', () => {
  test('returns the user, null on a 404, and the forbidden state on a 403', async () => {
    answering(() => Response.json({ id: 2, name: 'Ada', email: 'ada@example.com' }))
    expect(await asVisitor(() => getUser(2))).toMatchObject({ id: 2 })
    answering(() => Response.json({ type: 'about:blank', title: 'User not found', status: 404 }, { status: 404 }))
    expect(await asVisitor(() => getUser(2))).toBeNull()
    answering(forbidden('missing-permission', 'Missing permission user:read'))
    expect(await asVisitor(() => getUser(2))).toEqual({ forbidden: true, reason: 'missing-permission' })
  })

  test('throws any other error', async () => {
    answering(failing)
    expect(await asVisitor(() => getUser(2)).catch((error: { status: number }) => error)).toMatchObject({ status: 500 })
  })
})

describe('forbiddenFrom', () => {
  test('reads the reason, not the detail', () => {
    expect(forbiddenFrom({ reason: 'no-organization', detail: 'Missing permission user:list' })).toEqual({
      forbidden: true,
      reason: 'no-organization',
    })
    expect(forbiddenFrom({ reason: 'missing-permission' })).toEqual({ forbidden: true, reason: 'missing-permission' })
  })

  test('maps an unexpected or a null body to unknown, without throwing', () => {
    for (const body of [
      null,
      undefined,
      'Forbidden',
      403,
      {},
      { detail: 'No active organization' },
      { reason: 'expired' },
    ])
      expect(forbiddenFrom(body)).toEqual({ forbidden: true, reason: 'unknown' })
  })

  test('listUsers turns a 403 with a body it does not know, or none, into unknown', async () => {
    answering(() => new Response('<html>Forbidden</html>', { status: 403, headers: { 'content-type': 'text/html' } }))
    expect(await asVisitor(() => listUsers({ limit: 20, offset: 0 }))).toEqual({ forbidden: true, reason: 'unknown' })
    answering(() => new Response(null, { status: 403 }))
    expect(await asVisitor(() => listUsers({ limit: 20, offset: 0 }))).toEqual({ forbidden: true, reason: 'unknown' })
  })
})

describe('isForbidden', () => {
  test('tells the forbidden state from a page or a user', () => {
    expect(isForbidden({ forbidden: true, reason: 'no-organization' })).toBe(true)
    expect(isForbidden({ items: [], total: 0, hasMore: false })).toBe(false)
    expect(isForbidden({ id: 1, name: 'Ada', email: 'ada@example.com' })).toBe(false)
    expect(isForbidden(null)).toBe(false)
  })
})

describe('updateUser', () => {
  test('returns the updated user on success', async () => {
    answering(() => Response.json({ id: 1, name: 'Ada King', email: 'ada@example.com' }))
    expect(await asVisitor(() => updateUser({ id: 1, name: 'Ada King', email: 'ada@example.com' }))).toMatchObject({
      id: 1,
      name: 'Ada King',
      email: 'ada@example.com',
    })
  })

  test("returns 'not-found' on a 404 (no longer a member) and the forbidden state on a 403, without throwing", async () => {
    answering(() => Response.json({ type: 'about:blank', title: 'User not found', status: 404 }, { status: 404 }))
    expect(await asVisitor(() => updateUser({ id: 2, name: 'Ada', email: 'ada@example.com' }))).toBe('not-found')
    answering(forbidden('missing-permission', 'Missing permission user:update'))
    expect(await asVisitor(() => updateUser({ id: 2, name: 'Ada', email: 'ada@example.com' }))).toEqual({
      forbidden: true,
      reason: 'missing-permission',
    })
  })

  test("returns 'email-taken' on a 409, without throwing", async () => {
    answering(() => Response.json({ type: 'about:blank', title: 'Email already in use', status: 409 }, { status: 409 }))
    expect(await asVisitor(() => updateUser({ id: 1, name: 'Ada', email: 'taken@example.com' }))).toBe('email-taken')
  })

  test('throws any other error', async () => {
    answering(() =>
      Response.json({ type: 'about:blank', title: 'Internal server error', status: 500 }, { status: 500 }),
    )
    const failure = await asVisitor(() => updateUser({ id: 1, name: 'Ada', email: 'x@example.com' })).catch(
      (error: { status: number }) => error,
    )
    expect(failure).toMatchObject({ status: 500 })
  })
})
