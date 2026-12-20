import { describe, expect, test } from 'bun:test'
import { createUser, listUsers, removeMember, type UpdateUserBody, updateUser } from '../src'
import { memoryGateway, userRow } from './memory-gateway'

// The use-cases on an in-memory gateway: what reaches the port, in which order, and inside which transaction. The SQL
// itself (the unique email, the `for update`, the organization filter) is proved by the store, on PGlite, in
// packages/infra/database/test/stores/users.test.ts.

const OWNER = 'owner'
const ORG = 1

describe('createUser', () => {
  test('writes the user and its membership in one transaction', async () => {
    const { gateway, calls, memberships } = memoryGateway()
    const user = await createUser(gateway, {
      user: { name: 'Ada', email: 'ada@example.com' },
      organizationId: ORG,
      role: 'member',
    })
    if (user === 'email-taken') throw new Error('setup: the email is free')
    expect(user).toMatchObject({ name: 'Ada' })
    expect(calls).toEqual(['begin', 'insertUser', 'insertMembership', 'commit'])
    expect(memberships()).toEqual([{ userId: user.id, organizationId: ORG, role: 'member' }])
  })

  test("is 'email-taken' when the email is in use, and writes no membership", async () => {
    const { gateway, calls } = memoryGateway({ users: [{ ...userRow(1), email: 'ada@example.com' }] })
    expect(
      await createUser(gateway, {
        user: { name: 'Other', email: 'ada@example.com' },
        organizationId: ORG,
        role: 'member',
      }),
    ).toBe('email-taken')
    expect(calls).toEqual(['begin', 'insertUser', 'commit'])
  })
})

describe('listUsers', () => {
  test('pages the members and says whether more follow', async () => {
    const { gateway } = memoryGateway({
      users: [userRow(1), userRow(2), userRow(3)],
      memberships: [1, 2, 3].map((userId) => ({ userId, organizationId: ORG, role: 'member' })),
    })
    expect(await listUsers(gateway, { organizationId: ORG, limit: 2, offset: 0 })).toMatchObject({
      total: 3,
      hasMore: true,
    })
    expect((await listUsers(gateway, { organizationId: ORG, limit: 2, offset: 2 })).hasMore).toBe(false)
  })
})

describe('updateUser', () => {
  const seeded = () =>
    memoryGateway({
      users: [userRow(1, 'Grace'), userRow(2, 'Ada')],
      memberships: [
        { userId: 1, organizationId: ORG, role: OWNER },
        { userId: 2, organizationId: ORG, role: 'admin' },
      ],
    })

  test('locks the memberships of the actor and the target before it renames, inside one transaction', async () => {
    const { gateway, calls } = seeded()
    const updated = await updateUser(gateway, {
      id: 2,
      organizationId: ORG,
      actorId: 1,
      ownerRole: OWNER,
      patch: { name: 'Ada King' },
    })
    expect(updated).toMatchObject({ id: 2, name: 'Ada King' })
    expect(calls).toEqual(['begin', 'lock 1 1,2', 'renameMember id,name,organizationId', 'commit'])
  })

  test('a refusal writes nothing', async () => {
    const { gateway, calls } = seeded()
    expect(
      await updateUser(gateway, { id: 1, organizationId: ORG, actorId: 2, ownerRole: OWNER, patch: { name: 'X' } }),
    ).toBe('owner-only')
    expect(calls).toEqual(['begin', 'lock 1 2,1', 'commit'])
  })

  test('only the name reaches the gateway: an email cast in at runtime never does (AUTHZ-01, L3b)', async () => {
    const { gateway, calls } = seeded()
    const smuggled = { name: 'Ada King', email: 'mallory@example.com' } as unknown as UpdateUserBody
    await updateUser(gateway, { id: 2, organizationId: ORG, actorId: 2, ownerRole: OWNER, patch: smuggled })
    expect(calls).toContain('renameMember id,name,organizationId')
  })

  test('an absent name reaches the gateway as undefined, which refuses to write nothing, and rolls back', async () => {
    const { gateway, calls } = seeded()
    const emailOnly = { email: 'mallory@example.com' } as unknown as UpdateUserBody
    await expect(
      updateUser(gateway, { id: 2, organizationId: ORG, actorId: 2, ownerRole: OWNER, patch: emailOnly }),
    ).rejects.toThrow('No values to set')
    expect(calls.at(-1)).toBe('rollback')
  })
})

describe('removeMember', () => {
  const seeded = () =>
    memoryGateway({
      users: [userRow(1), userRow(2), userRow(3)],
      memberships: [
        { userId: 1, organizationId: ORG, role: OWNER },
        { userId: 2, organizationId: ORG, role: 'admin' },
        { userId: 3, organizationId: ORG, role: 'member' },
        { userId: 1, organizationId: 2, role: OWNER },
      ],
    })

  test('locks every membership of the organization before it removes one', async () => {
    const { gateway, calls, memberships } = seeded()
    expect(await removeMember(gateway, { userId: 3, organizationId: ORG, actorId: 2, ownerRole: OWNER })).toBe(
      'removed',
    )
    expect(calls).toEqual(['begin', 'lock 1 all', 'deleteMembership', 'commit'])
    expect(memberships().filter((row) => row.userId === 3)).toEqual([])
  })

  test("'self' when the actor names itself, before any lock", async () => {
    const { gateway, calls, memberships } = seeded()
    expect(await removeMember(gateway, { userId: 2, organizationId: ORG, actorId: 2, ownerRole: OWNER })).toBe('self')
    expect(calls).toEqual([])
    expect(memberships()).toHaveLength(4)
  })

  test('a refusal removes nothing', async () => {
    const { gateway, calls, memberships } = seeded()
    expect(await removeMember(gateway, { userId: 1, organizationId: ORG, actorId: 2, ownerRole: OWNER })).toBe(
      'owner-only',
    )
    expect(calls).not.toContain('deleteMembership')
    expect(memberships()).toHaveLength(4)
  })
})
