import { safeRedirect } from '@tc96/auth-actions'

/** Where the auth pages send the visitor once signed in, and the query their links carry to the other auth page. */
export type AuthRedirect = {
  /** The `?redirect=` of `search` when `safeRedirect` accepts it on the admin, else the admin's home. */
  target: string
  /** `?redirect=<target>` when the target is not the admin's home, else `''`: appended to `/sign-in` or `/sign-up`. */
  carry: string
}

/**
 * The redirect of an auth page whose query is `search` (`window.location.search`). The admin sends an absolute admin
 * URL in `?redirect=` (`loginUrl` with its `returnTo`); a value `safeRedirect` refuses (`//evil.example`,
 * `https://evil.example`, `javascript:…`) becomes the admin's home and is not carried.
 */
export function authRedirect(search: string, adminUrl: string): AuthRedirect {
  const target = safeRedirect(new URLSearchParams(search).get('redirect'), adminUrl)
  const home = safeRedirect(null, adminUrl)
  return { target, carry: target === home ? '' : `?${new URLSearchParams({ redirect: target })}` }
}
