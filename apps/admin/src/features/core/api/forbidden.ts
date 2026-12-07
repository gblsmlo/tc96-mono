/**
 * Why the api refused a route with 403 (AUTHZ-01), read from the `reason` extension member of its Problem
 * Details: the session has no active organization (a user who just signed up belongs to none), or the role in it
 * lacks the route's permission (a `member` on the users routes). `unknown` is any other body: an api of another version, a proxy's page.
 */
export type ForbiddenReason = 'no-organization' | 'missing-permission' | 'unknown'

/**
 * What a server function returns, instead of throwing, when the api answers 403: the route shows the
 * no-permission state, not its error screen.
 */
export type Forbidden = { forbidden: true; reason: ForbiddenReason }

const KNOWN: ReadonlySet<unknown> = new Set<ForbiddenReason>(['no-organization', 'missing-permission'])

/**
 * The 403 body of the api (`forbiddenProblem` of `@tc96/auth-api`) as a `Forbidden`, read defensively: its `reason`
 * when it is one this admin knows, `unknown` otherwise, `null` and a body that is not an object included. Never the
 * `detail` text, which is for people.
 */
export const forbiddenFrom = (problem: unknown): Forbidden => {
  const reason = (problem as { reason?: unknown } | null | undefined)?.reason
  return { forbidden: true, reason: KNOWN.has(reason) ? (reason as ForbiddenReason) : 'unknown' }
}

export const isForbidden = (value: unknown): value is Forbidden =>
  typeof value === 'object' && value !== null && (value as { forbidden?: unknown }).forbidden === true
