import type { Database } from '@tc96/database'
import * as schema from '@tc96/database/schemas'
import { createUserBody, updateUserBody } from '@tc96/users/contract'
import { and, eq, isNull, ne } from 'drizzle-orm'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { APIError, createAuthMiddleware } from 'better-auth/api'
import { betterAuth } from 'better-auth/minimal'
import { organization } from 'better-auth/plugins/organization'
import type { z } from 'zod'

const { members } = schema

export type AuthOptions = {
  /** At least 32 characters of high entropy: `openssl rand -base64 32`. */
  secret: string
  /** The api's own origin, where `/api/auth/*` is served. */
  baseURL: string
  /** The parent domain (`example.com`) that shares the session cookie with the admin; absent keeps it host-only. */
  cookieDomain?: string
  /** Exactly the origins the api trusts besides its own, passed through untouched. */
  trustedOrigins?: string[]
  /** Replaces Better Auth's scrypt. Only `@tc96/auth/testing` passes one: production keeps the default. */
  passwordHasher?: {
    hash(password: string): Promise<string>
    verify(data: { hash: string; password: string }): Promise<boolean>
  }
}

/** The most memberships a workspace holds, archived ones included (AC-21). */
export const MEMBERSHIP_LIMIT = 25

// A field the contract refuses answers 400, as Better Auth's own validation does.
const orRefuse = <T>(result: z.ZodSafeParseResult<T>): T => {
  if (result.success) return result.data
  const message = result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ')
  throw APIError.from('BAD_REQUEST', { code: 'INVALID_USER_FIELDS', message })
}

const refuse = (status: 'BAD_REQUEST' | 'FORBIDDEN', code: string, message: string) =>
  APIError.from(status, { code, message })

// The workspace as a Better Auth organization (ADR-0001 §1). The api's workspace routes are the only HTTP door;
// they reach the plugin through `auth.api.*`, so the rules the plugin does not hold live in its hooks.
const workspacePlugin = (db: Database) =>
  organization({
    allowUserToCreateOrganization: false,
    creatorRole: 'owner',
    disableOrganizationDeletion: true,
    membershipLimit: MEMBERSHIP_LIMIT,
    organizationHooks: {
      // The slug is fixed at creation (AC-15): no door, server-side included, changes it.
      beforeUpdateOrganization: async ({ organization }) => {
        if (organization.slug !== undefined) throw refuse('BAD_REQUEST', 'SLUG_IS_FIXED', 'The slug cannot change')
      },
      // A member is archived (`members.archivedAt`), never removed (AC-17 to AC-19).
      beforeRemoveMember: async () => {
        throw refuse('FORBIDDEN', 'MEMBERS_ARE_ARCHIVED', 'A member is archived, not removed')
      },
      // The plugin counts every owner row; the owner who cannot be lowered is the last *active* one (AC-20).
      beforeUpdateMemberRole: async ({ member, newRole }) => {
        if (newRole.split(',').includes('owner')) return
        const memberId = Number(member.id)
        const [target] = await db.select().from(members).where(eq(members.id, memberId))
        if (!target || target.role !== 'owner' || target.archivedAt) return
        const otherOwners = await db.$count(
          members,
          and(
            eq(members.organizationId, target.organizationId),
            eq(members.role, 'owner'),
            isNull(members.archivedAt),
            ne(members.id, memberId),
          ),
        )
        if (otherOwners === 0) throw refuse('BAD_REQUEST', 'LAST_OWNER', 'A workspace keeps one active owner')
      },
    },
  })

/**
 * The Better Auth instance, built on the tables of `@tc96/database`. Its user is the `users` row, so
 * an account and a domain user are one identity: `usePlural` points the models at `users`,
 * `sessions`, `accounts` and `verifications`, and `serial` lets Postgres generate the integer ids.
 *
 * Better Auth is the only door that creates a user, and its writes go through the users contract:
 * its own endpoints check `name` for a string at most (`/update-user` not even that), so the hooks
 * trim, bound and normalize `name` and `email` the way every other door does.
 *
 * The organization plugin is the workspace, with every HTTP path it registers closed in `disabledPaths`
 * (read from its own endpoints): the api's routes are the only door, calling `auth.api.*` server-side.
 *
 * Better Auth answers every id as a string (`session.user.id` is `'1'`); a core function takes it
 * back with `Number()`.
 */
export const createAuth = (
  db: Database,
  { secret, baseURL, cookieDomain, trustedOrigins, passwordHasher }: AuthOptions,
) => {
  const workspaces = workspacePlugin(db)
  const disabledPaths = Object.values(workspaces.endpoints).flatMap((endpoint) =>
    typeof endpoint.path === 'string' ? [endpoint.path] : [],
  )
  return betterAuth({
    secret,
    baseURL,
    trustedOrigins,
    disabledPaths,
    plugins: [workspaces],
    hooks: {
      // `leaveOrganization` runs no organization hook: it deletes the row and counts archived owners.
      // A global `before` hook runs for `auth.api` calls too, so leaving is refused on every door (AC-19, AC-20).
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path === '/organization/leave') {
          throw refuse('FORBIDDEN', 'MEMBERS_ARE_ARCHIVED', 'A member is archived, not removed')
        }
      }),
    },
    database: drizzleAdapter(db, { provider: 'pg', schema, usePlural: true }),
    advanced: {
      database: { generateId: 'serial' },
      ...(cookieDomain ? { crossSubDomainCookies: { enabled: true, domain: cookieDomain } } : {}),
    },
    emailAndPassword: { enabled: true, ...(passwordHasher ? { password: passwordHasher } : {}) },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => ({
            data: { ...user, ...orRefuse(createUserBody.safeParse({ name: user.name, email: user.email })) },
          }),
        },
        update: {
          // Better Auth also updates the row on its own (`emailVerified`, `updatedAt`): only a write
          // that carries `name` or `email` is parsed.
          before: async (user) => {
            const fields = Object.fromEntries(
              (['name', 'email'] as const).filter((key) => user[key] !== undefined).map((key) => [key, user[key]]),
            )
            if (Object.keys(fields).length === 0) return
            return { data: { ...user, ...orRefuse(updateUserBody.safeParse(fields)) } }
          },
        },
      },
    },
  })
}

export type Auth = ReturnType<typeof createAuth>
export type AuthSession = Auth['$Infer']['Session']
