import { and, asc, count, eq, gte, inArray, lt, type SQL, type SQLWrapper, sql } from 'drizzle-orm'
import type { Database } from '../clients/postgres'
import { members, organizations, signInAttempts } from '../schemas'

/**
 * The failed sign-ins of the api, in `sign_in_attempts`: the port `signInAttempts` of `createAuth` in
 * `@tc96/auth-config` (written here by shape, since infra imports no sdk). The email comes in normalized.
 */
export type SignInAttemptStore = {
  countFailuresSince(email: string, since: Date): Promise<number>
  recordFailure(email: string, at: Date, forgetBefore: Date): Promise<void>
}

/** The sign-in attempt store on `db`. Opens nothing: the composition root passes the database it opened. */
export function createSignInAttemptStore(db: Database): SignInAttemptStore {
  return {
    async countFailuresSince(email, since) {
      const [row] = await db
        .select({ failures: count() })
        .from(signInAttempts)
        .where(and(eq(signInAttempts.email, email), gte(signInAttempts.attemptedAt, since)))
      return row?.failures ?? 0
    },

    // Every row out of the window goes with the new one, whatever its email, so the table only holds the last
    // 15 minutes of failures.
    async recordFailure(email, at, forgetBefore) {
      await db.delete(signInAttempts).where(lt(signInAttempts.attemptedAt, forgetBefore))
      await db.insert(signInAttempts).values({ email, attemptedAt: at })
    },
  }
}

/**
 * The memberships of an organization, in `members`, the auth family's table: the only writer besides Better Auth. The
 * users domain reaches them through its own port (`UsersTransaction` of `@tc96/users`, written here by shape), and the
 * api's composition root hands this store to the users store, so both run in one transaction (ARCH-06).
 */
export type MembershipStore = {
  insertMembership(input: { userId: number; organizationId: number; role: string }): Promise<void>
  lockMemberships(organizationId: number, userIds?: readonly number[]): Promise<{ userId: number; role: string }[]>
  deleteMembership(input: { userId: number; organizationId: number }): Promise<void>
  /** The filter "`userId` is a member of `organizationId`", for a query of another store on its own table. */
  memberOf(userId: SQLWrapper, organizationId: number): SQL
}

/** The membership store on `tx`: the transaction the caller opened, or the database. */
export function createMembershipStore(tx: Database): MembershipStore {
  return {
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

    async deleteMembership({ userId, organizationId }) {
      await tx.delete(members).where(and(eq(members.userId, userId), eq(members.organizationId, organizationId)))
    },

    // A correlated `exists`, so the caller's query stays one statement and pages in SQL.
    memberOf: (userId, organizationId) =>
      sql`exists (select 1 from ${members} where ${members.userId} = ${userId} and ${members.organizationId} = ${organizationId})`,
  }
}

/** The organizations, in `organizations`, the auth family's table, as the stores of other capabilities may read them. */
export type OrganizationStore = {
  /** Every organization id, in id order. */
  ids(): Promise<number[]>
}

/** The organization store on `db`. The api's or the worker's composition root hands it to a store that needs it. */
export function createOrganizationStore(db: Database): OrganizationStore {
  return {
    ids: () =>
      db
        .select({ id: organizations.id })
        .from(organizations)
        .orderBy(asc(organizations.id))
        .then((rows) => rows.map(({ id }) => id)),
  }
}
