import type { AuthSchema } from '@tc96/auth-schemas/tables'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { betterAuth } from 'better-auth/minimal'
import { organization, type OrganizationOptions } from 'better-auth/plugins/organization'
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core'

export type AuthOptions = {
  /** The consumer's schema object: `users` and the six tables of `authSchema`, under these keys. Other keys are ignored. */
  schema: AuthSchema & Record<string, unknown>
  /** At least 32 characters of high entropy: `openssl rand -base64 32`. */
  secret: string
  /** The api's own origin, where `/api/auth/*` is served. */
  baseURL: string
  /** Origins allowed to call `/api/auth/*` with credentials, such as a web app's own origin. */
  trustedOrigins?: string[]
  /** Parent domain the session cookie is set on (`example.com`), so every subdomain shares it; host-only when unset. */
  cookieDomain?: string
  /** Options of Better Auth's organization plugin, passed as they are. Default `{}`: the plugin is on, without teams. */
  organization?: OrganizationOptions
}

/**
 * The Better Auth instance, built on the consumer's database and schema. Its user is the consumer's `users` row,
 * so an account and a domain user are one identity: `usePlural` points the models at `users`, `sessions`,
 * `accounts`, `verifications`, `organizations`, `members` and `invitations`, and `serial` lets Postgres generate
 * the integer ids.
 *
 * Better Auth answers every id as a string (`session.user.id` is `'1'`); a core function takes it back with
 * `Number()`. `session.activeOrganizationId` is typed string but arrives as a number (the plugin declares no
 * `references` on it, so the adapter skips its id conversion): always go through `Number()`.
 *
 * `db` is any drizzle Postgres database (node-postgres, Bun SQL, PGlite) whatever its schema generic: the adapter
 * reads the tables from `options.schema`, not from the client.
 */
export const createAuth = (db: PgDatabase<PgQueryResultHKT, any>, options: AuthOptions) =>
  betterAuth({
    secret: options.secret,
    baseURL: options.baseURL,
    trustedOrigins: options.trustedOrigins,
    database: drizzleAdapter(db, { provider: 'pg', schema: options.schema, usePlural: true }),
    advanced: {
      database: { generateId: 'serial' },
      ...(options.cookieDomain && { crossSubDomainCookies: { enabled: true, domain: options.cookieDomain } }),
    },
    emailAndPassword: { enabled: true },
    plugins: [organization(options.organization ?? {})],
  })

export type Auth = ReturnType<typeof createAuth>
export type AuthSession = Auth['$Infer']['Session']
