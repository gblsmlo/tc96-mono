import { platformRoleSchema } from '@tc96/auth-schemas/access'
import { type AuthApiAnswer, createAuthApi } from '../../core'
import type { PlatformRefused, PlatformUser, PlatformUsersView, PlatformWrite } from '../lib/platform-users'

type StoredUser = { id: string | number; name: string; email: string; role?: string | null; banned?: boolean | null }

/** How many users the screen reads at once: enough for a scaffold; paging is a project's call. */
const USERS_READ = '100'

const failure = (path: string, answer: AuthApiAnswer<unknown>) =>
  new Error(`${path} answered ${answer.status}${answer.ok ? '' : ` ${answer.code ?? ''}`}`.trim())

/**
 * Every user of the platform, of any organization (Better Auth's `GET /admin/list-users`), oldest first, and the id
 * of whoever is looking (`GET /get-session`). Only a platform role with `user:list` reads it: any other answers
 * `PlatformRefused` (401 or 403), an organization's owner included; any other failure throws.
 */
export async function listPlatformUsers(): Promise<PlatformUsersView | PlatformRefused> {
  const api = createAuthApi()
  const [list, session] = await Promise.all([
    api.get<{ users: StoredUser[] }>('/admin/list-users', {
      limit: USERS_READ,
      sortBy: 'createdAt',
      sortDirection: 'asc',
    }),
    api.get<{ user: { id: string | number } } | null>('/get-session'),
  ])
  if (!list.ok && (list.status === 401 || list.status === 403)) return { refused: true }
  if (!list.ok) throw failure('GET /admin/list-users', list)
  const users: PlatformUser[] = list.data.users.map(({ id, name, email, role, banned }) => ({
    id: String(id),
    name,
    email,
    role: role ?? platformRoleSchema.enum.user,
    banned: banned === true,
  }))
  const selfId = session.ok && session.data ? String(session.data.user.id) : null
  return { users, selfId }
}

const writeOf = (path: string, answer: AuthApiAnswer<unknown>): PlatformWrite => {
  if (answer.ok) return { ok: true }
  if (answer.status >= 500) throw failure(path, answer)
  return { ok: false, forbidden: answer.status === 403, ...(answer.code && { code: answer.code }) }
}

/**
 * Bans a user (`POST /admin/ban-user`): `user:ban`. Better Auth deletes the user's sessions and refuses every new one
 * until the unban; it refuses a platform admin who bans themself.
 */
export async function banUser(userId: string) {
  return writeOf('POST /admin/ban-user', await createAuthApi().post('/admin/ban-user', { userId }))
}

/** Lifts a ban (`POST /admin/unban-user`): `user:ban`. The user signs in again. */
export async function unbanUser(userId: string) {
  return writeOf('POST /admin/unban-user', await createAuthApi().post('/admin/unban-user', { userId }))
}
