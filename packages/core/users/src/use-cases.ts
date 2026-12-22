import type { CreateUserBody, ListUsersQuery, UpdateUserBody } from './contract'
import type { OrganizationScope, UsersGateway } from './gateway'
import { type OwnerRule, pageOf, removalRefusal, updateRefusal } from './rules'

// What the users domain does. Every use-case takes the gateway first and its input second, and returns an expected
// outcome as a value (a refusal of the contract, or `undefined` for a member that is not found), never as an
// exception. A use-case that writes opens the transaction itself, through the gateway: the caller never does.

export type CreateUserInput = OrganizationScope & { user: CreateUserBody; role: string }

/**
 * Creates the user and makes it a member of the organization with `role` (the api passes `DEFAULT_ROLE` of
 * `@tc96/auth-schemas/access`), in one transaction. `'email-taken'` when the email is in use, and then nothing is
 * written.
 */
export const createUser = (users: UsersGateway, { user, organizationId, role }: CreateUserInput) =>
  users.transaction(async (tx) => {
    const created = await tx.insertUser(user)
    if (!created) return 'email-taken' as const
    await tx.insertMembership({ userId: created.id, organizationId, role })
    return created
  })

export async function listUsers(users: UsersGateway, input: OrganizationScope & ListUsersQuery) {
  const { items, total } = await users.listMembers(input)
  return pageOf(items, total, input.offset)
}

/** One member of the organization, or `undefined` for an unknown id and for a user who is not a member. */
export const getUserById = (users: UsersGateway, input: OrganizationScope & { id: number }) => users.findMember(input)

/**
 * The signed-in user's own row, with no organization scope: `GET /me` reads the caller itself, who may belong to no
 * organization yet. Never call it with an id that came from a request.
 */
export const getSessionUser = (users: UsersGateway, id: number) => users.findSessionUser(id)

/**
 * The names of `ids`, for another capability that shows who did something (activity's actor). No organization scope:
 * the caller already holds the ids, read in its own organization. An unknown or deleted user is left out.
 */
export const getUserNames = (users: UsersGateway, ids: readonly number[]) => users.findNames(ids)

export type UpdateUserInput = OrganizationScope & OwnerRule & { id: number; patch: UpdateUserBody }

/**
 * Changes a member's name: the patch has no email (AUTHZ-01, gap L3b), which only the person changes, through Better
 * Auth's verified `changeEmail`. The memberships of the actor and the target are locked before `updateRefusal` reads
 * them, so the rule and the change see the same roles. `undefined` for a user who is not a member.
 */
export const updateUser = (users: UsersGateway, { id, organizationId, actorId, ownerRole, patch }: UpdateUserInput) =>
  users.transaction(async (tx) => {
    const refusal = updateRefusal(await tx.lockMemberships(organizationId, [actorId, id]), {
      targetId: id,
      actorId,
      ownerRole,
    })
    if (refusal) return refusal
    // The name, by name, never the patch: a key the type does not allow (an `email` cast in at runtime) never reaches
    // the gateway, and an absent name reaches it as `undefined`, which writes nothing.
    return tx.renameMember({ id, organizationId, name: patch.name })
  })

export type RemoveMemberInput = OrganizationScope & OwnerRule & { userId: number }

/**
 * Removes the user from the organization: its membership only. `'self'` when the actor names itself: leaving is
 * Better Auth's `organization/leave`, which keeps its own last-owner rule, so nothing is locked or written. Every
 * membership of the organization is locked before `removalRefusal` counts the owners, so two concurrent removals of
 * its last two owners cannot both pass. `'last-owner'` is not reached here (an admin gets `'owner-only'` first, and an
 * owner removing itself gets `'self'`): it stays in `removalRefusal` for any other caller of the rule.
 */
export const removeMember = (users: UsersGateway, { userId, organizationId, actorId, ownerRole }: RemoveMemberInput) =>
  userId === actorId
    ? Promise.resolve('self' as const)
    : users.transaction(async (tx) => {
        const refusal = removalRefusal(await tx.lockMemberships(organizationId), {
          targetId: userId,
          actorId,
          ownerRole,
        })
        if (refusal) return refusal
        await tx.deleteMembership({ userId, organizationId })
        return 'removed' as const
      })

/** The use-cases bound to their gateway: what the composition root hands to a server module (ARCH-APP-04). */
export const createUsersUseCases = (users: UsersGateway) => ({
  createUser: (input: CreateUserInput) => createUser(users, input),
  listUsers: (input: OrganizationScope & ListUsersQuery) => listUsers(users, input),
  getUserById: (input: OrganizationScope & { id: number }) => getUserById(users, input),
  getSessionUser: (id: number) => getSessionUser(users, id),
  getUserNames: (ids: readonly number[]) => getUserNames(users, ids),
  updateUser: (input: UpdateUserInput) => updateUser(users, input),
  removeMember: (input: RemoveMemberInput) => removeMember(users, input),
})

export type UsersUseCases = ReturnType<typeof createUsersUseCases>
