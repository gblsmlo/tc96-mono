import type { AuthFetch } from './auth-client'

/**
 * Ends the session through the app's own `/api/auth` proxy (`POST ${proxyBase}/sign-out`) and throws when it fails.
 * It does not navigate: where to go next is the consumer's call (for example `redirectTo(loginUrl(webUrl))`).
 */
export async function signOutThroughProxy(proxyBase = '/api/auth', fetch: AuthFetch = globalThis.fetch): Promise<void> {
  const response = await fetch(`${proxyBase}/sign-out`, { method: 'POST' })
  if (!response.ok) throw new Error(`signOutThroughProxy: sign-out failed with ${response.status}`)
}
