import type { User, UsersGateway, UsersTransaction } from '@tc96/users'
import { and, asc, eq, exists, inArray, sql } from 'drizzle-orm'
import type { PgColumn } from 'drizzle-orm/pg-core'
import type { Database } from '../clients/postgres'
import { members, users } from '../schemas'

// The users store: the SQL behind the `UsersGateway` port of @tc96/users (ADR-0011). It knows the tables; the
// domain knows the rules. Queries read only the public columns: a caller may hand an answer straight to a browser.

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

const userTransaction = (tx: Database): UsersTransaction => ({
  // The unique email decides, not a select before the insert.
  async insertUser(user) {
    const [created] = await tx
      .insert(users)
      .values({ name: user.name, email: user.email })
      .onConflictDoNothing({ target: users.email })
      .returning(publicUserColumns)
    return created
  },

  async insertMembership({ userId, organizationId, role }) {
    await tx.insert(members).values({ userId, organizationId, role })
  },

  // `for update`, in `members.id` order, so every caller locks in the same order and two removals never deadlock.
  async lockMemberships(organizationId, userIds) {
    return await tx
      .select({ userId: members.userId, role: members.role })
      .from(members)
      .where(
        userIds
          ? and(eq(members.organizationId, organizationId), inArray(members.userId, [...userIds]))
          : eq(members.organizationId, organizationId),
      )
      .orderBy(asc(members.id))
      .for('update')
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

  async deleteMembership({ userId, organizationId }) {
    await tx.delete(members).where(and(eq(members.userId, userId), eq(members.organizationId, organizationId)))
  },
})

/** The users gateway on `db`. Opens nothing: the composition root passes the database it opened. */
export function createUserStore(db: Database): UsersGateway {
  return {
    transaction: (work) => db.transaction((tx) => work(userTransaction(tx))),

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
