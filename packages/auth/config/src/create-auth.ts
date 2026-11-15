import { CREATOR_ROLE } from '@tc96/auth-schemas/access'
import type * as databaseSchema from '@tc96/database/schemas'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { betterAuth, type BetterAuthOptions } from 'better-auth/minimal'
import { organization, type OrganizationOptions } from 'better-auth/plugins/organization'
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core'
import { accessControl, accessRoles } from './access-control'

/**
 * The seven tables Better Auth reads and writes, typed from `@tc96/database/schemas` by `import type` only (sdk may
 * import infra, and `@tc96/database` imports no `@tc96/auth-*`, so there is no cycle): the schema still comes in as an
 * argument, so the database package never reaches the bundle of this one.
 */
export type AuthTables = Pick<
  typeof databaseSchema,
  'users' | 'organizations' | 'sessions' | 'accounts' | 'verifications' | 'members' | 'invitations'
>

export type AuthOptions = {
  /** The schema namespace of `@tc96/database/schemas`, as the api passes it: the seven tables of `AuthTables`, under these keys. Other keys are ignored. */
  schema: AuthTables & Record<string, unknown>
  /** At least 32 characters of high entropy: `openssl rand -base64 32`. */
  secret: string
  /** The api's own origin, where `/api/auth/*` is served. */
  baseURL: string
  /** Origins allowed to call `/api/auth/*` with credentials, such as a web app's own origin. */
  trustedOrigins?: string[]
  /** Parent domain the session cookie is set on (`example.com`), so every subdomain shares it; host-only when unset. */
  cookieDomain?: string
  /**
   * Options of Better Auth's organization plugin, spread over the family's defaults, so any key here wins: the access
   * control of `@tc96/auth-schemas/access` (`ac`, `roles`), `creatorRole: CREATOR_ROLE` (the owner) and
   * `allowUserToCreateOrganization: true`. The plugin is on, without teams.
   */
  organization?: OrganizationOptions
}

type SessionCreateBefore = NonNullable<
  NonNullable<NonNullable<NonNullable<BetterAuthOptions['databaseHooks']>['session']>['create']>['before']
>

/**
 * Before a session row is written, points it at the user's oldest membership, unless it already has an active
 * organization (or the user has none, or the hook runs outside a request). Read through Better Auth's adapter, so the
 * consumer's tables stay an argument.
 */
const activateOldestOrganization: SessionCreateBefore = async (session, ctx) => {
  if (session.activeOrganizationId || !ctx) return
  const [membership] = await ctx.context.adapter.findMany<{ organizationId: string | number }>({
    // The `members` table: with `usePlural`, the adapter resolves it to the organization plugin's member model.
    model: 'members',
    where: [{ field: 'userId', value: session.userId }],
    sortBy: { field: 'createdAt', direction: 'asc' },
    limit: 1,
  })
  if (membership) return { data: { ...session, activeOrganizationId: membership.organizationId } }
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
 * Authorization (AUTHZ-01): the organization plugin answers from the roles and grants of `@tc96/auth-schemas/access`
 * (`accessControl`, `accessRoles`); whoever creates an organization becomes its owner. A new session activates the
 * user's oldest organization, so a member who signs in again is not left without an active one (`hasPermission`
 * answers from the role in the active organization).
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
    databaseHooks: { session: { create: { before: activateOldestOrganization } } },
    plugins: [
      organization({
        ac: accessControl,
        roles: accessRoles,
        creatorRole: CREATOR_ROLE,
        allowUserToCreateOrganization: true,
        ...options.organization,
      }),
    ],
  })

export type Auth = ReturnType<typeof createAuth>
export type AuthSession = Auth['$Infer']['Session']
