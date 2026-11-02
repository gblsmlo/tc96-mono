import type { Database } from '@tc96/database'
import { type AuthOptions, buildAuth } from './builder'

export { type AuthOptions, CLIENT_IP_HEADER, MEMBERSHIP_LIMIT } from './builder'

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
 * Passwords hash and verify with Better Auth's default scrypt: no option here replaces it.
 *
 * Better Auth answers every id as a string (`session.user.id` is `'1'`); a core function takes it
 * back with `Number()`.
 */
export const createAuth = (db: Database, options: AuthOptions) => buildAuth(db, options)

export type Auth = ReturnType<typeof createAuth>
export type AuthSession = Auth['$Infer']['Session']
