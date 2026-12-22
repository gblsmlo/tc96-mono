import { platformRoleSchema } from '@tc96/auth-schemas/access'
import { type AuthApiError, createAuthApi } from '../../core'
import type { PlatformRefused, PlatformUser, PlatformUsersView, PlatformWrite } from '../lib/platform-users'

/** How many users the screen reads at once: enough for a scaffold; paging is a project's call. */
const USERS_READ = 100

const failure = (path: string, error: AuthApiError) =>
  new Error(`${path} answered ${error.status} ${error.code ?? ''}`.trim())

/**
 * Every user of the platform, of any organization (Better Auth's `GET /admin/list-users`), oldest first, and the id
 * of whoever is looking (`GET /get-session`). Only a platform role with `user:list` reads it: any other answers
 * `PlatformRefused` (401 or 403), an organization's owner included; any other failure throws.
 */
export async function listPlatformUsers(): Promise<PlatformUsersView | PlatformRefused> {
  const api = createAuthApi()
  const [list, session] = await Promise.all([
    api.admin.listUsers({ query: { limit: USERS_READ, sortBy: 'createdAt', sortDirection: 'asc' } }),
    api.getSession(),
  ])
  if (list.error && (list.error.status === 401 || list.error.status === 403)) return { refused: true }
  if (list.error) throw failure('GET /admin/list-users', list.error)
  const users: PlatformUser[] = list.data.users.map(({ id, name, email, role, banned }) => ({
    id: String(id),
    name,
    email,
    role: role ?? platformRoleSchema.enum.user,
    banned: banned === true,
  }))
  const selfId = session.data ? String(session.data.user.id) : null
  return { users, selfId }
}

const writeOf = (path: string, { error }: { error: AuthApiError | null }): PlatformWrite => {
  if (!error) return { ok: true }
  if (error.status >= 500) throw failure(path, error)
  return { ok: false, forbidden: error.status === 403, ...(error.code && { code: error.code }) }
}

/**
 * Bans a user (`POST /admin/ban-user`): `user:ban`. Better Auth deletes the user's sessions and refuses every new one
 * until the unban; it refuses a platform admin who bans themself.
 */
export async function banUser(userId: string) {
  return writeOf('POST /admin/ban-user', await createAuthApi().admin.banUser({ userId }))
}

/** Lifts a ban (`POST /admin/unban-user`): `user:ban`. The user signs in again. */
export async function unbanUser(userId: string) {
  return writeOf('POST /admin/unban-user', await createAuthApi().admin.unbanUser({ userId }))
}
