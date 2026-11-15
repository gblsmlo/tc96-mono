import type { AuthClientResponse, AuthErrorLike } from './auth-client'
import { NETWORK_ERROR_MESSAGE } from './auth-messages'

/**
 * Internal (not in the barrel): runs a Better Auth client call, and resolves a call that rejects (better-fetch rejects
 * when `fetch` itself fails: the api is down, the network is gone, CORS refused it) to an error response with the
 * pt-BR network message and no code, so no action throws and a form always reaches one of its callbacks.
 */
export async function reachClient<TResponse extends AuthClientResponse>(
  call: () => Promise<TResponse>,
): Promise<TResponse | { data?: undefined; error: AuthErrorLike }> {
  try {
    return await call()
  } catch {
    return { error: { message: NETWORK_ERROR_MESSAGE } }
  }
}
