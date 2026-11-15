import type { AuthFetch } from '@tc96/auth-actions'

/** How long the admin waits for the api before giving up on a request. */
export const UPSTREAM_TIMEOUT_MS = 10_000

/**
 * The failure of the call to the api itself (unreachable, refused, or past the timeout), told apart from any other
 * error around it: a body that cannot be read or a bad header is not the api's fault, and must not become a 502.
 */
export class UpstreamError extends Error {
  readonly timedOut: boolean
  constructor(cause: unknown) {
    const timedOut = cause instanceof Error && cause.name === 'TimeoutError'
    super(timedOut ? 'the api did not answer in time' : 'the api could not be reached', { cause })
    this.name = 'UpstreamError'
    this.timedOut = timedOut
  }
}

/**
 * `fetch` (the global one, read on each call, by default) with a timeout of `ms`, whose own rejection becomes an
 * `UpstreamError`. An abort signal the caller passes still applies, with the timeout.
 */
export function upstreamFetch(
  fetch: AuthFetch = (input, init) => globalThis.fetch(input, init),
  ms = UPSTREAM_TIMEOUT_MS,
): AuthFetch {
  return async (input, init) => {
    const timeout = AbortSignal.timeout(ms)
    const signal = init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout
    try {
      return await fetch(input, { ...init, signal })
    } catch (error) {
      throw new UpstreamError(error)
    }
  }
}
