import type { Membership, User, UsersGateway, UsersTransaction } from '../src'

type MemberRow = Membership & { organizationId: number }

/**
 * The users gateway in memory, for the use-cases on their own: no database, no SQL. It records every call in `calls`,
 * in order (`begin`, `lock 1 2,3`, `renameMember id,name,organizationId`, `commit`), so a test can read what reached
 * the port and when. A transaction that throws is rolled back.
 */
export function memoryGateway(seed: { users?: User[]; memberships?: MemberRow[] } = {}) {
  let users: User[] = [...(seed.users ?? [])]
  let memberships: MemberRow[] = [...(seed.memberships ?? [])]
  const calls: string[] = []
  let nextId = Math.max(0, ...users.map((user) => user.id)) + 1

  const isMember = (userId: number, organizationId: number) =>
    memberships.some((row) => row.userId === userId && row.organizationId === organizationId)

  const tx: UsersTransaction = {
    async insertUser(user) {
      calls.push('insertUser')
      if (users.some((row) => row.email === user.email)) return undefined
      const now = new Date()
      const created = { id: nextId++, ...user, emailVerified: false, image: null, createdAt: now, updatedAt: now }
      users.push(created)
      return created
    },
    async insertMembership({ userId, organizationId, role }) {
      calls.push('insertMembership')
      memberships.push({ userId, organizationId, role })
    },
    async lockMemberships(organizationId, userIds) {
      calls.push(`lock ${organizationId} ${userIds ? userIds.join(',') : 'all'}`)
      return memberships
        .filter((row) => row.organizationId === organizationId && (!userIds || userIds.includes(row.userId)))
        .map(({ userId, role }) => ({ userId, role }))
    },
    async renameMember(input) {
      calls.push(`renameMember ${Object.keys(input).sort().join(',')}`)
      if (input.name === undefined) throw new Error('No values to set')
      if (!isMember(input.id, input.organizationId)) return undefined
      const user = users.find((row) => row.id === input.id)
      if (user) user.name = input.name
      return user
    },
    async deleteMembership({ userId, organizationId }) {
      calls.push('deleteMembership')
      memberships = memberships.filter((row) => !(row.userId === userId && row.organizationId === organizationId))
    },
  }

  const gateway: UsersGateway = {
    async transaction(work) {
      calls.push('begin')
      const before = { users: structuredClone(users), memberships: structuredClone(memberships) }
      try {
        const result = await work(tx)
        calls.push('commit')
        return result
      } catch (error) {
        ;({ users, memberships } = before)
        calls.push('rollback')
        throw error
      }
    },
    async listMembers({ organizationId, limit, offset }) {
      const members = users.filter((user) => isMember(user.id, organizationId)).sort((a, b) => a.id - b.id)
      return { items: members.slice(offset, offset + limit), total: members.length }
    },
    async findMember({ id, organizationId }) {
      return isMember(id, organizationId) ? users.find((user) => user.id === id) : undefined
    },
    async findSessionUser(id) {
      return users.find((user) => user.id === id)
    },
    async findNames(ids) {
      return users.filter((user) => ids.includes(user.id)).map(({ id, name }) => ({ id, name }))
    },
  }

  return { gateway, calls, memberships: () => memberships }
}

/** A user row as the store would answer it. */
export const userRow = (id: number, name = `User ${id}`): User => ({
  id,
  name,
  email: `user${id}@example.com`,
  emailVerified: false,
  image: null,
  createdAt: new Date(0),
  updatedAt: new Date(0),
})
