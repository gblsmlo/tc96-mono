import { describe, expect, spyOn, test } from 'bun:test'
import { QueryClient } from '@tanstack/react-query'
import { parseUserId } from '../src/features/users/lib/user-id'
import { usersMutations } from '../src/features/users/lib/users-mutations'
import { usersQueries } from '../src/features/users/lib/users-queries'

describe('parseUserId', () => {
  test('reads a positive integer', () => {
    expect(parseUserId('7')).toBe(7)
  })

  test.each(['abc', '0', '-1', '1.5', ''])('is null for %p', (segment) => {
    expect(parseUserId(segment)).toBeNull()
  })
})

describe('usersQueries', () => {
  test('a list key carries the page, so another page is another entry', () => {
    expect([...usersQueries.list({ limit: 20, offset: 20 }).queryKey]).toEqual([
      'users',
      'list',
      { limit: 20, offset: 20 },
    ])
  })

  test('every read sits under the key a mutation invalidates', () => {
    expect(usersQueries.list({ limit: 20, offset: 0 }).queryKey[0]).toBe(usersQueries.all[0])
    expect(usersQueries.detail(1).queryKey[0]).toBe(usersQueries.all[0])
  })
})

const user = {
  id: 2,
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  emailVerified: false,
  image: null,
  createdAt: new Date(0),
  updatedAt: new Date(0),
}
const forbidden = { forbidden: true as const, reason: 'missing-permission' as const }
const rename = { id: 2, name: 'Ada Lovelace' }

/** Runs a mutation's `onSuccess` with a client whose invalidation is observed. */
const afterSaving = async <T, V>(
  options: {
    mutationKey?: readonly unknown[]
    onSuccess?: (data: T, variables: V, onMutateResult: undefined, context: never) => unknown
  },
  result: T,
  variables: V,
) => {
  const client = new QueryClient()
  const invalidate = spyOn(client, 'invalidateQueries')
  await options.onSuccess?.(result, variables, undefined, {
    client,
    meta: undefined,
    mutationKey: options.mutationKey,
  } as never)
  return invalidate
}

describe('usersMutations', () => {
  test('a saved name invalidates every users read', async () => {
    const invalidate = await afterSaving(usersMutations.update, user, rename)
    expect(invalidate).toHaveBeenCalledWith({ queryKey: usersQueries.all })
  })

  test.each([
    ['a 403', forbidden],
    ['a user who is not a member', 'not-found' as const],
  ])('a refusal (%s) invalidates nothing', async (_name, result) => {
    const invalidate = await afterSaving(usersMutations.update, result, rename)
    expect(invalidate).not.toHaveBeenCalled()
  })
})
