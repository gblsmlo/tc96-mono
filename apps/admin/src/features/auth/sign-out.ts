import { type AuthFetch, redirectTo, signOutThroughProxy } from '@tc96/auth-actions'

/**
 * Ends the session through the admin's own `/api/auth` proxy, then leaves for `signInUrl` (the web's sign-in). A
 * failed sign-out throws and stays on the page: the session is still there. `fetch` and `leave` are the browser's by
 * default; a test passes doubles.
 */
export async function signOutAndLeave(
  signInUrl: string,
  { fetch = globalThis.fetch, leave = redirectTo }: { fetch?: AuthFetch; leave?: (url: string) => void } = {},
): Promise<void> {
  await signOutThroughProxy('/api/auth', fetch)
  leave(signInUrl)
}
