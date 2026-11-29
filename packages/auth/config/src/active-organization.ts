import { ROLE_GRANTS, roleSchema } from '@tc96/auth-schemas/access'
import type { BetterAuthOptions } from 'better-auth/minimal'

/** One membership as the adapter reads it from the `members` table. */
export type Membership = {
  id: string | number
  organizationId: string | number
  role: string
  createdAt: Date | string
}

/**
 * Resources every role works on, which manage nothing: `task` (TASKS-01) is the organization's daily work, granted to
 * `member` too. Counting it would make every role manage something, and a new session would stop preferring the
 * organization where the role can open the admin's home (`/users`).
 */
const WORK_RESOURCES: ReadonlySet<string> = new Set(['task'])

/**
 * Whether a role grants anything beyond reading the access control (`ac:read`, which every role has) and the work
 * resources: today `owner` and `admin`, not `member`. A comma-separated role (Better Auth allows `admin,member`)
 * manages when one of its parts does; a role the contract does not know manages nothing.
 */
export const managesSomething = (role: string) =>
  role.split(',').some((part) => {
    const known = roleSchema.safeParse(part.trim())
    if (!known.success) return false
    return Object.entries(ROLE_GRANTS[known.data]).some(
      ([resource, actions]) =>
        !WORK_RESOURCES.has(resource) &&
        (actions as readonly string[]).some((action) => !(resource === 'ac' && action === 'read')),
    )
  })

const time = (value: Date | string) => new Date(value).getTime()

/**
 * The membership a new session activates: the oldest one whose role manages something, else the oldest one. Oldest
 * is `createdAt`, then `id`, so two memberships created in the same instant always give the same answer. Preferring a
 * managing role keeps an owner or an admin who is also a plain member elsewhere from landing, at each sign-in, on the
 * organization where every route answers 403 (the admin has no organization switcher yet, AUTHZ-01 gap L1).
 */
export const pickActiveMembership = <M extends Membership>(memberships: readonly M[]): M | undefined => {
  const sorted = [...memberships].sort((a, b) => time(a.createdAt) - time(b.createdAt) || Number(a.id) - Number(b.id))
  return sorted.find((membership) => managesSomething(membership.role)) ?? sorted[0]
}

/** How many memberships a sign-in reads to choose from: far more than a person holds. */
const MEMBERSHIPS_READ = 100

type SessionCreateBefore = NonNullable<
  NonNullable<NonNullable<NonNullable<BetterAuthOptions['databaseHooks']>['session']>['create']>['before']
>

/**
 * Before a session row is written, points it at `pickActiveMembership` of the user's memberships, unless it already
 * has an active organization (or the user has none, or the hook runs outside a request). Read through Better Auth's
 * adapter, so the consumer's tables stay an argument.
 */
export const activateOrganization: SessionCreateBefore = async (session, ctx) => {
  if (session.activeOrganizationId || !ctx) return
  const memberships = await ctx.context.adapter.findMany<Membership>({
    // The `members` table: with `usePlural`, the adapter resolves it to the organization plugin's member model.
    model: 'members',
    where: [{ field: 'userId', value: session.userId }],
    sortBy: { field: 'createdAt', direction: 'asc' },
    limit: MEMBERSHIPS_READ,
  })
  const picked = pickActiveMembership(memberships)
  if (picked) return { data: { ...session, activeOrganizationId: picked.organizationId } }
}
