import { afterEach, describe, expect, spyOn, test } from 'bun:test'
import { isEmailAvailable } from '../src/features/users/api/check-email-available'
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

  test('compares case-insensitively', async () => {
    answering(page([{ id: 2, email: 'ADA@EXAMPLE.COM' }]))
    expect(await asVisitor(() => isEmailAvailable({ email: 'ada@example.com', excludeId: 1 }))).toBe(false)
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
