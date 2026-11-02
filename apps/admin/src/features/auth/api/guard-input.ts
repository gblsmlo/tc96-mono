import { z } from 'zod'

/**
 * The path a guard builds a redirect from (the login return, the workspace home): one `/` not followed by `/` or `\`,
 * so it is a path on the admin and never `//host`, `/\host` or an absolute URL that a redirect could carry off it
 * (AC-01).
 */
export const sameOriginPath = z.string().regex(/^\/(?![/\\])/, 'Expected a path on this site')

/** What `getAppContextFn` and `getOnboardingFn` take: the path the user asked for. */
export const guardInput = z.object({ path: sameOriginPath })
