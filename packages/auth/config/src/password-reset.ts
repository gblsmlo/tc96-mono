import type { BetterAuthOptions } from 'better-auth/minimal'

/** A reset link lasts 30 minutes from the request. */
export const RESET_LINK_LIFETIME_SECONDS = 30 * 60

/** The prefix of the `verifications` row Better Auth writes for a reset link, followed by its token. */
const RESET_LINK_IDENTIFIER = 'reset-password:'

type VerificationCreateBefore = NonNullable<
  NonNullable<NonNullable<NonNullable<BetterAuthOptions['databaseHooks']>['verification']>['create']>['before']
>

/**
 * Before the row of a new reset link is written, deletes the user's earlier reset links, so only the newest one works.
 * Any other verification row passes untouched. Better Auth writes a reset link only inside its request, so a missing
 * request context is a bug, refused rather than left with two working links.
 */
export const dropEarlierResetLinks: VerificationCreateBefore = async (verification, ctx) => {
  if (!verification.identifier.startsWith(RESET_LINK_IDENTIFIER)) return
  if (!ctx) throw new Error('a reset link was created outside a request: the earlier links could not be dropped')
  await ctx.context.adapter.deleteMany({
    model: 'verification',
    where: [
      { field: 'value', value: verification.value },
      { field: 'identifier', operator: 'starts_with', value: RESET_LINK_IDENTIFIER },
    ],
  })
}
