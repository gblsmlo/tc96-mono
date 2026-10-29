import type { Database } from '@tc96/database'
import * as schema from '@tc96/database/schemas'
import { createUserBody, updateUserBody } from '@tc96/users/contract'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { APIError } from 'better-auth/api'
import { betterAuth } from 'better-auth/minimal'
import type { z } from 'zod'

export type AuthOptions = {
  /** At least 32 characters of high entropy: `openssl rand -base64 32`. */
  secret: string
  /** The api's own origin, where `/api/auth/*` is served. */
  baseURL: string
}

// A field the contract refuses answers 400, as Better Auth's own validation does.
const orRefuse = <T>(result: z.ZodSafeParseResult<T>): T => {
  if (result.success) return result.data
  const message = result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ')
  throw APIError.from('BAD_REQUEST', { code: 'INVALID_USER_FIELDS', message })
}

/**
 * The Better Auth instance, built on the tables of `@tc96/database`. Its user is the `users` row, so
 * an account and a domain user are one identity: `usePlural` points the models at `users`,
 * `sessions`, `accounts` and `verifications`, and `serial` lets Postgres generate the integer ids.
 *
 * Better Auth is the only door that creates a user, and its writes go through the users contract:
 * its own endpoints check `name` for a string at most (`/update-user` not even that), so the hooks
 * trim, bound and normalize `name` and `email` the way every other door does.
 *
 * Better Auth answers every id as a string (`session.user.id` is `'1'`); a core function takes it
 * back with `Number()`.
 */
export const createAuth = (db: Database, { secret, baseURL }: AuthOptions) =>
  betterAuth({
    secret,
    baseURL,
    database: drizzleAdapter(db, { provider: 'pg', schema, usePlural: true }),
    advanced: { database: { generateId: 'serial' } },
    emailAndPassword: { enabled: true },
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

export type Auth = ReturnType<typeof createAuth>
export type AuthSession = Auth['$Infer']['Session']
