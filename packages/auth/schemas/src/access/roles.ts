import { z } from 'zod'

/**
 * The roles a member holds in an organization, as Better Auth's organization plugin names them. The one place these
 * words are written: every other `src/**` imports them from here (`test/access-single-source.test.ts`).
 */
export const ROLES = ['owner', 'admin', 'member'] as const

/** One role of `ROLES`, as a zod 4 schema, for a body or a query that carries a role. */
export const roleSchema = z.enum(ROLES)

export type Role = z.infer<typeof roleSchema>

/** The role of whoever creates an organization: `createAuth`'s `creatorRole`. */
export const CREATOR_ROLE = 'owner' satisfies Role
