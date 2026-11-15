/**
 * Why the api refused a users route with 403 (AUTHZ-01): the session has no active organization (a user who just
 * signed up belongs to none), or the role in it lacks the `user` permission (a `member`).
 */
export type ForbiddenReason = 'no-organization' | 'missing-permission'

/**
 * What a users server function returns, instead of throwing, when the api answers 403: the route shows the
 * no-permission state, not its error screen. Trying again would not change the role.
 */
export type Forbidden = { forbidden: true; reason: ForbiddenReason }

/** The `detail` of the api's 403 Problem Details (`forbiddenProblem` of `@tc96/auth-api`), read as a reason. */
export const forbiddenFrom = (problem: { detail?: string }): Forbidden => ({
  forbidden: true,
  reason: problem.detail === 'No active organization' ? 'no-organization' : 'missing-permission',
})

export const isForbidden = (value: unknown): value is Forbidden =>
  typeof value === 'object' && value !== null && (value as { forbidden?: unknown }).forbidden === true
