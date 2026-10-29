import type { Database } from '@tc96/database'
import { users } from '@tc96/database/schemas'
import { and, asc, eq, getTableColumns } from 'drizzle-orm'
import { type ListUsersQuery, type UpdateUserBody, userResponse } from './contract'

// Every function takes `(db, input)` and returns an expected outcome as a value (`undefined`,
// `'email-taken'`), never as an exception. Queries read only the columns of `userResponse`: a
// caller may hand the result straight to a browser. There is no `createUser`: Better Auth creates
// every user (`@tc96/auth`), with an account to sign in with.

const tableColumns = getTableColumns(users)
const publicUserColumns = Object.fromEntries(
  Object.keys(userResponse.shape).map((key) => [key, tableColumns[key as keyof typeof tableColumns]]),
) as Pick<typeof tableColumns, keyof typeof userResponse.shape>

export async function listUsers(db: Database, { limit, offset }: ListUsersQuery) {
  const [items, total] = await Promise.all([
    db.select(publicUserColumns).from(users).orderBy(asc(users.id)).limit(limit).offset(offset),
    db.$count(users),
  ])
  return { items, total, hasMore: offset + items.length < total }
}

export async function getUserById(db: Database, id: number) {
  const [user] = await db.select(publicUserColumns).from(users).where(eq(users.id, id))
  return user
}

export type UpdateUserInput = { id: number; patch: UpdateUserBody }

// A new email is not verified yet: `emailVerified` stays true only when the email does not change.
// The SET reads the row before the update, so one statement decides it.
export async function updateUser(db: Database, { id, patch }: UpdateUserInput) {
  const verified = patch.email ? { emailVerified: and(eq(users.email, patch.email), users.emailVerified) } : {}
  try {
    const [user] = await db
      .update(users)
      .set({ ...patch, ...verified })
      .where(eq(users.id, id))
      .returning(publicUserColumns)
    return user
  } catch (error) {
    if (patch.email && isUniqueViolation(error)) return 'email-taken' as const
    throw error
  }
}

export async function deleteUser(db: Database, id: number) {
  const deleted = await db.delete(users).where(eq(users.id, id)).returning({ id: users.id })
  return deleted.length > 0
}

// An UPDATE has no ON CONFLICT, so the constraint error is caught. Drizzle wraps the driver error in
// `cause`; PGlite and postgres.js put SQLSTATE 23505 in `code`, Bun SQL in `errno`.
function isUniqueViolation(error: unknown): boolean {
  for (let current = error; current instanceof Error; current = current.cause) {
    const { code, errno } = current as { code?: unknown; errno?: unknown }
    if (code === '23505' || errno === '23505') return true
  }
  return false
}
