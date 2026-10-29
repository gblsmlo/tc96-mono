import { describe, expect, mock, test } from 'bun:test'

// The two server functions under test call the same `api-client`, with different shapes of the
// Eden treaty client (`.users.get(...)` and `.users({ id }).patch(...)`), so one mock covers both.
let page: { items: Array<{ id: number; email: string }>; total: number; hasMore: boolean }
let patchResult: { data: { id: number; name: string; email: string } | null; error: { status: number } | null }

await mock.module('../src/features/users/api/api-client', () => ({
  createApiClient: () => ({
    users: Object.assign((_params: { id: number }) => ({ patch: async () => patchResult }), {
      get: async () => ({ data: page, error: null }),
    }),
  }),
}))

const { isEmailAvailable } = await import('../src/features/users/api/check-email-available')
const { updateUser } = await import('../src/features/users/api/update-user')

describe('isEmailAvailable', () => {
  test('is false when another user already has the email', async () => {
    page = { items: [{ id: 2, email: 'grace@example.com' }], total: 1, hasMore: false }
    expect(await isEmailAvailable({ email: 'grace@example.com', excludeId: 1 })).toBe(false)
  })

  test("is true for the user's own current email", async () => {
    page = { items: [{ id: 1, email: 'ada@example.com' }], total: 1, hasMore: false }
    expect(await isEmailAvailable({ email: 'ada@example.com', excludeId: 1 })).toBe(true)
  })

  test('is true when nobody has the email', async () => {
    page = { items: [], total: 0, hasMore: false }
    expect(await isEmailAvailable({ email: 'new@example.com', excludeId: 1 })).toBe(true)
  })

  test('compares case-insensitively', async () => {
    page = { items: [{ id: 2, email: 'ADA@EXAMPLE.COM' }], total: 1, hasMore: false }
    expect(await isEmailAvailable({ email: 'ada@example.com', excludeId: 1 })).toBe(false)
  })
})

describe('updateUser', () => {
  test('returns the updated user on success', async () => {
    patchResult = { data: { id: 1, name: 'Ada King', email: 'ada@example.com' }, error: null }
    expect(await updateUser({ id: 1, name: 'Ada King', email: 'ada@example.com' })).toMatchObject({
      id: 1,
      name: 'Ada King',
      email: 'ada@example.com',
    })
  })

  test("returns 'email-taken' on a 409, without throwing", async () => {
    patchResult = { data: null, error: { status: 409 } }
    expect(await updateUser({ id: 1, name: 'Ada', email: 'taken@example.com' })).toBe('email-taken')
  })

  test('throws any other error', async () => {
    patchResult = { data: null, error: { status: 500 } }
    const failure = await updateUser({ id: 1, name: 'Ada', email: 'x@example.com' }).catch(
      (error: { status: number }) => error,
    )
    expect(failure).toEqual({ status: 500 })
  })
})
