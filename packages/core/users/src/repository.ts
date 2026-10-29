import type { Database } from '@tc96/database'
import { asc, eq, getTableColumns } from 'drizzle-orm'
import { type CreateUserBody, type ListUsersQuery, publicUserFields, type UpdateUserBody } from './contract'
import { users } from './schema'

/**
 * Data access for users. Every function takes the same two arguments, in the same order
 * (DRZ-CORE-03):
 *
 * 1. `db`: a {@link Database}, meaning any Postgres driver (Bun SQL, PGlite) or a transaction
 *    opened on one.
 * 2. the input: one object when there is more than one value (`{ id, patch }`), the bare value
 *    when there is only one (`id`).
 *
 * An expected outcome comes back as a value, never as an exception: `undefined` when no user has
 * the id, `'email-taken'`. The caller decides what each one becomes (the api answers 404 or 409).
 * SQLSTATE 23505 never leaves this file.
 *
 * Every `select` and every `returning` lists `publicUserColumns`, never the whole row. Those are
 * the Drizzle columns of the contract's {@link publicUserFields}, built from it so the two lists
 * cannot drift. A caller may hand what these functions return straight to a browser, with no
 * response schema in between, so a column the contract does not expose must not be read at all.
 * A function that one day needs a hidden column (a password hash, for a login) selects it by name
 * and keeps it to itself.
 */

const tableColumns = getTableColumns(users)
const publicUserColumns = Object.fromEntries(
  Object.keys(publicUserFields).map((key) => [key, tableColumns[key as keyof typeof tableColumns]]),
) as Pick<typeof tableColumns, keyof typeof publicUserFields>

/**
 * Writes a new user. The unique email column decides, not a select before the insert —
 * DRZ-QUERY-06.
 *
 * @param db - The database, or the caller's transaction.
 * @param input - The name and email, as `createUserBody` accepts them.
 * @returns The user, or `undefined` when the email is taken.
 */
export async function createUser(db: Database, input: CreateUserBody) {
  const [user] = await db
    .insert(users)
    .values(input)
    .onConflictDoNothing({ target: users.email })
    .returning(publicUserColumns)
  return user
}

/**
 * One page of users, in id order.
 *
 * @param db - The database, or a transaction.
 * @param input - How many (`limit`) after how many (`offset`).
 * @returns The users, how many exist, and whether another page follows.
 */
export async function listUsers(db: Database, { limit, offset }: ListUsersQuery) {
  const [items, total] = await Promise.all([
    db.select(publicUserColumns).from(users).orderBy(asc(users.id)).limit(limit).offset(offset),
    db.$count(users),
  ])
  return { items, total, hasMore: offset + items.length < total }
}

/**
 * @param db - The database, or a transaction.
 * @param id - Whose user. A single value, so not wrapped in an object.
 * @returns The user, or `undefined` when no user has this id.
 */
export async function getUserById(db: Database, id: number) {
  const [user] = await db.select(publicUserColumns).from(users).where(eq(users.id, id))
  return user
}

export type UpdateUserInput = { id: number; patch: UpdateUserBody }

/**
 * Changes only the fields given, and `updatedAt` moves with them. `patch` is never `{}`: the
 * contract refuses it before `set()` would throw "No values to set" — DRZ-ZOD-06.
 *
 * @param db - The database, or a transaction.
 * @param input - Whose user (`id`) and the fields to change (`patch`).
 * @returns The user; `'email-taken'` when the new email belongs to another user; `undefined` when
 * no user has this id.
 */
export async function updateUser(db: Database, { id, patch }: UpdateUserInput) {
  try {
    const [user] = await db.update(users).set(patch).where(eq(users.id, id)).returning(publicUserColumns)
    return user
  } catch (error) {
    if (patch.email && isUniqueViolation(error)) return 'email-taken' as const
    throw error
  }
}

/**
 * @param db - The database, or a transaction.
 * @param id - Whose user. A single value, so not wrapped in an object.
 * @returns `true` when a user was removed, `false` when no user had this id.
 */
export async function deleteUser(db: Database, id: number) {
  const deleted = await db.delete(users).where(eq(users.id, id)).returning({ id: users.id })
  return deleted.length > 0
}

/**
 * Whether a failed query broke a unique constraint (SQLSTATE 23505). Drizzle wraps the driver's
 * error in DrizzleQueryError, with the original on `cause`; node-postgres, postgres.js and PGlite
 * put the SQLSTATE in `code`, Bun SQL in `errno`. An UPDATE has no ON CONFLICT, and a select
 * before it would race, so catching the constraint's error is how `updateUser` sees a taken email.
 */
function isUniqueViolation(error: unknown): boolean {
  for (let current = error; current instanceof Error; current = current.cause) {
    const { code, errno } = current as { code?: unknown; errno?: unknown }
    if (code === '23505' || errno === '23505') return true
  }
  return false
}
