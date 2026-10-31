import type { Database } from '@tc96/database'
import { getUserById, updateUser } from '@tc96/users'
import type { ListUsersQuery, UpdateUserBody } from '@tc96/users/contract'
import { listMembers } from '@tc96/workspaces'

/**
 * The users service. The logic lives in the users and workspaces packages as plain `(db, input)` functions;
 * what is written here is the use case only this api has: the template's user routes deny by default, so a
 * read answers only the users that are members of the caller's workspace, and a write only the caller's own user.
 */
type Scope = { organizationId: number; userId: number }

// The user ids of the caller's workspace, in id order.
const workspaceUserIds = async (db: Database, scope: Scope) =>
  (await listMembers(db, scope)).map((member) => member.user.id).sort((a, b) => a - b)

export async function listWorkspaceUsers(db: Database, scope: Scope, { limit, offset }: ListUsersQuery) {
  const ids = await workspaceUserIds(db, scope)
  const found = await Promise.all(ids.slice(offset, offset + limit).map((id) => getUserById(db, id)))
  const items = found.filter((user) => user !== undefined)
  return { items, total: ids.length, hasMore: offset + items.length < ids.length }
}

// Another workspace's user and an unknown id are the same `undefined`.
export async function getWorkspaceUser(db: Database, scope: Scope, id: number) {
  return (await workspaceUserIds(db, scope)).includes(id) ? getUserById(db, id) : undefined
}

// A write touches only the caller's own user; any other id is `undefined`, as if it did not exist.
export async function updateOwnUser(db: Database, scope: Scope, { id, patch }: { id: number; patch: UpdateUserBody }) {
  return id === scope.userId ? updateUser(db, { id, patch }) : undefined
}

export { getUserById }
