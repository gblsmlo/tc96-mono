import type { User, UsersGateway, UsersTransaction } from '@tc96/users'
import { and, asc, eq, exists, sql } from 'drizzle-orm'
import type { PgColumn } from 'drizzle-orm/pg-core'
import type { Database } from '../clients/postgres'
import { members, users } from '../schemas'

// The users store: the SQL behind the `UsersGateway` port of @tc96/users. It knows the `users` table and reads
// `members` only to scope a query; the domain knows the rules. Queries read only the public columns: a caller may hand an answer straight to a browser.

// The columns of `User`, named: `satisfies` fails the typecheck on a key missing from the contract or one it does not
// have, and the port's return types fail it when a column's type drifts.
const publicUserColumns = {
  id: users.id,
  name: users.name,
  email: users.email,
  emailVerified: users.emailVerified,
  image: users.image,
  createdAt: users.createdAt,
  updatedAt: users.updatedAt,
} satisfies Record<keyof User, PgColumn>

/** `users.id` is a member of `organizationId`: the filter of every scoped query (a correlated `exists`). */
const isMemberOf = (db: Database, organizationId: number) =>
  exists(
    db
      .select({ one: sql`1` })
      .from(members)
      .where(and(eq(members.userId, users.id), eq(members.organizationId, organizationId))),
  )

/** The membership half of `UsersTransaction`: auth's store, handed in by the composition root (ARCH-06). */
export type MembershipsOn = (
  tx: Database,
) => Pick<UsersTransaction, 'insertMembership' | 'lockMemberships' | 'deleteMembership'>

const userTransaction = (tx: Database, memberships: MembershipsOn): UsersTransaction => ({
  ...memberships(tx),
  // The unique email decides, not a select before the insert.
  async insertUser(user) {
    const [created] = await tx
      .insert(users)
      .values({ name: user.name, email: user.email })
      .onConflictDoNothing({ target: users.email })
      .returning(publicUserColumns)
    return created
  },

  // The column is named, never a patch: `updatedAt` moves by its `$onUpdate`, and `name: undefined` makes drizzle refuse
  // the empty `set()` ("No values to set"), which the contract's `{}` refusal keeps the api from reaching.
  async renameMember({ id, organizationId, name }) {
    const [user] = await tx
      .update(users)
      .set({ name })
      .where(and(eq(users.id, id), isMemberOf(tx, organizationId)))
      .returning(publicUserColumns)
    return user
  },
})

/**
 * The users gateway on `db`. Opens nothing: the composition root passes the database it opened, and `memberships`,
 * auth's membership store (`createMembershipStore`). This store writes no `members` row itself.
 */
export function createUserStore(db: Database, memberships: MembershipsOn): UsersGateway {
  return {
    transaction: (work) => db.transaction((tx) => work(userTransaction(tx, memberships))),

    async listMembers({ organizationId, limit, offset }) {
      const scoped = isMemberOf(db, organizationId)
      const [items, total] = await Promise.all([
        db.select(publicUserColumns).from(users).where(scoped).orderBy(asc(users.id)).limit(limit).offset(offset),
        db.$count(users, scoped),
      ])
      return { items, total }
    },

    async findMember({ id, organizationId }) {
      const [user] = await db
        .select(publicUserColumns)
        .from(users)
        .where(and(eq(users.id, id), isMemberOf(db, organizationId)))
      return user
    },

    async findSessionUser(id) {
      const [user] = await db.select(publicUserColumns).from(users).where(eq(users.id, id))
      return user
    },
  }
}
