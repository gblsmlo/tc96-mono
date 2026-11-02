import type { Database } from '@tc96/database'
import * as schema from '@tc96/database/schemas'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { betterAuth } from 'better-auth/minimal'
import { organization } from 'better-auth/plugins'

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
 * `sessions`, `accounts`, `verifications`, `organizations`, `members` and `invitations`, and `serial` lets Postgres generate the integer ids.
 *
 * Better Auth answers every id as a string (`session.user.id` is `'1'`); a core function takes it
 * back with `Number()`. `session.activeOrganizationId` is typed string but arrives as a number (the plugin
 * declares no `references` on it, so the adapter skips its id conversion): always go through `Number()`.
 */
export const createAuth = (db: Database, { secret, baseURL, trustedOrigins }: AuthOptions) =>
  betterAuth({
    secret,
    baseURL,
    trustedOrigins,
    database: drizzleAdapter(db, { provider: 'pg', schema, usePlural: true }),
    advanced: { database: { generateId: 'serial' } },
    emailAndPassword: { enabled: true },
    plugins: [organization()],
  })

export type Auth = ReturnType<typeof createAuth>
export type AuthSession = Auth['$Infer']['Session']
