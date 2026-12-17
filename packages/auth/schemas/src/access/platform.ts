import { z } from 'zod'

/**
 * Every resource of the platform's access control and the actions it has: Better Auth's default statements of the
 * `admin` plugin, copied as data because a contract imports `zod` only. `@tc96/auth-config` builds
 * `createAccessControl(PLATFORM_STATEMENTS)` from it, and its tests fail when a Better Auth upgrade changes the
 * defaults: this copy follows every upgrade by hand.
 *
 * The platform sits above every organization: these actions act on any user and any session, whatever organization
 * they belong to. They are a separate access control from `STATEMENTS`, read from the user's own platform role, never
 * from a role in an organization.
 */
export const PLATFORM_STATEMENTS = {
  user: [
    'create',
    'list',
    'set-role',
    'ban',
    'impersonate',
    'impersonate-admins',
    'delete',
    'set-password',
    'set-email',
    'get',
    'update',
  ],
  session: ['list', 'revoke', 'delete'],
} as const

export type PlatformStatements = typeof PLATFORM_STATEMENTS
export type PlatformResource = keyof PlatformStatements
export type PlatformAction<R extends PlatformResource = PlatformResource> = PlatformStatements[R][number]

/**
 * The roles a user holds on the platform, as Better Auth's `admin` plugin names them, kept in `users.role`. The one
 * place these words are written for the platform; they are not the roles of an organization, even where a word is the
 * same.
 */
export const PLATFORM_ROLES = ['admin', 'user'] as const

export const platformRoleSchema = z.enum(PLATFORM_ROLES)

export type PlatformRole = z.infer<typeof platformRoleSchema>

/** The platform role of every new user: the `admin` plugin's `defaultRole`. */
export const DEFAULT_PLATFORM_ROLE = 'user' satisfies PlatformRole

/** What one platform role may do: for each resource it touches, the actions it is granted. */
export type PlatformRoleGrants = { readonly [R in PlatformResource]: readonly PlatformAction<R>[] }

/**
 * The platform's permission matrix. `admin` lists the users of every organization, reads one, bans and unbans one
 * (which ends the user's sessions), and lists and revokes sessions; `user` does nothing on the platform.
 *
 * No role may impersonate (`impersonate`, `impersonate-admins`) or change a platform role (`set-role`), so nobody,
 * a platform admin included, gets either through the api: the first platform admin is granted by whoever operates the
 * database. Creating, deleting and editing a user, and setting a password or an email, stay out as well.
 */
export const PLATFORM_ROLE_GRANTS = {
  admin: {
    user: ['list', 'get', 'ban'],
    session: ['list', 'revoke'],
  },
  user: {
    user: [],
    session: [],
  },
} as const satisfies Record<PlatformRole, PlatformRoleGrants>

/** Whether `role` may do `action` on `resource` on the platform, read from `PLATFORM_ROLE_GRANTS`. */
export const platformRoleCan = <R extends PlatformResource>(
  role: PlatformRole,
  resource: R,
  action: PlatformAction<R>,
): boolean => {
  const actions: readonly string[] = PLATFORM_ROLE_GRANTS[role][resource]
  return actions.includes(action)
}
