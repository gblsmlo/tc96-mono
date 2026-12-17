import { TOO_MANY_ATTEMPTS_CODE } from '@tc96/auth-schemas/errors'
import { APIError } from 'better-auth/api'

/**
 * Where the failed sign-ins of an email are kept, so the limit holds across api processes and restarts: the api passes
 * the database store (`createSignInAttemptStore` of `@tc96/database/stores`). The email arrives normalized.
 */
export type SignInAttemptGateway = {
  /** How many sign-ins of `email` failed at or after `since`. */
  countFailuresSince(email: string, since: Date): Promise<number>
  /** Keeps one failed sign-in of `email` at `at`, and may forget every failure before `forgetBefore`. */
  recordFailure(email: string, at: Date, forgetBefore: Date): Promise<void>
}

/** How many failed sign-ins of one email the window allows: the next attempt is refused, whatever its password. */
export const SIGN_IN_FAILURE_LIMIT = 5
/** The window the failures are counted in, sliding: a failure older than this no longer counts. */
export const SIGN_IN_FAILURE_WINDOW_MS = 15 * 60 * 1000

const UNAUTHORIZED = 401

/**
 * The failures of one process, for a `createAuth` built with no gateway (tests, a script): they are lost on restart
 * and not shared between processes, so an api always passes its database store.
 */
export const createMemorySignInAttempts = (): SignInAttemptGateway => {
  const failures = new Map<string, Date[]>()
  return {
    async countFailuresSince(email, since) {
      return (failures.get(email) ?? []).filter((at) => at >= since).length
    },
    async recordFailure(email, at, forgetBefore) {
      for (const [key, dates] of failures) {
        const kept = dates.filter((date) => date >= forgetBefore)
        if (kept.length === 0) failures.delete(key)
        else failures.set(key, kept)
      }
      failures.set(email, [...(failures.get(email) ?? []), at])
    },
  }
}

const windowStart = (now: Date) => new Date(now.getTime() - SIGN_IN_FAILURE_WINDOW_MS)

/**
 * Refuses a sign-in of `email` with 429 `TOO_MANY_ATTEMPTS` once it failed `SIGN_IN_FAILURE_LIMIT` times in the last
 * 15 minutes, from any IP, before the password is even checked, so the right password is refused too. Another email is
 * not affected.
 */
export const refuseSignInOverLimit = async (attempts: SignInAttemptGateway, email: string) => {
  const failures = await attempts.countFailuresSince(email, windowStart(new Date()))
  if (failures < SIGN_IN_FAILURE_LIMIT) return
  throw new APIError('TOO_MANY_REQUESTS', {
    code: TOO_MANY_ATTEMPTS_CODE,
    message: 'Too many failed sign-ins for this email. Wait a few minutes and try again.',
  })
}

/**
 * Counts a sign-in of `email` as failed when Better Auth answered 401 (an unknown email or a wrong password). Any other
 * answer counts nothing: a success, an unverified email (403), a malformed body (400), or the limit's own 429.
 */
export const recordSignInFailure = async (attempts: SignInAttemptGateway, email: string, returned: unknown) => {
  if (!(returned instanceof APIError) || returned.statusCode !== UNAUTHORIZED) return
  const now = new Date()
  await attempts.recordFailure(email, now, windowStart(now))
}
