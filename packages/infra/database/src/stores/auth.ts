import { and, count, eq, gte, lt } from 'drizzle-orm'
import type { Database } from '../clients/postgres'
import { signInAttempts } from '../schemas'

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
