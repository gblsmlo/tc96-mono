import type { Database } from '@tc96/database'
import * as schema from '@tc96/database/schemas'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { betterAuth } from 'better-auth/minimal'

export type AuthOptions = {
  /** At least 32 characters of high entropy: `openssl rand -base64 32`. */
  secret: string
  /** The api's own origin, where `/api/auth/*` is served. */
  baseURL: string
  /** Origins allowed to call `/api/auth/*` with credentials, such as a web app's own origin. */
  trustedOrigins?: string[]
}

/**
 * The Better Auth instance, built on the tables of `@tc96/database`. Its user is the `users` row, so
 * an account and a domain user are one identity: `usePlural` points the models at `users`,
 * `sessions`, `accounts` and `verifications`, and `serial` lets Postgres generate the integer ids.
 *
 * Better Auth answers every id as a string (`session.user.id` is `'1'`); a core function takes it
 * back with `Number()`.
 */
export const createAuth = (db: Database, { secret, baseURL, trustedOrigins }: AuthOptions) =>
  betterAuth({
    secret,
    baseURL,
    trustedOrigins,
    database: drizzleAdapter(db, { provider: 'pg', schema, usePlural: true }),
    advanced: { database: { generateId: 'serial' } },
    emailAndPassword: { enabled: true },
  })

export type Auth = ReturnType<typeof createAuth>
export type AuthSession = Auth['$Infer']['Session']
