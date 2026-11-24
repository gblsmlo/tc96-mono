/**
 * The absolute URL of `/reset-password` on `origin` (the web's own, `window.location.origin`): the `redirectTo` of the
 * reset request, which Better Auth checks against its `trustedOrigins` (the api's `WEB_URL`).
 */
export const resetPasswordUrl = (origin: string): string => new URL('/reset-password', origin).href

/**
 * What the reset link brought to `/reset-password`: Better Auth's link sends the visitor there with `?token=<token>`,
 * or with `?error=INVALID_TOKEN` when the link is unknown or expired. `token` is `null` when the link cannot be used
 * (no token, an empty one, or an error), and the page shows the invalid-link state.
 */
export type ResetLink = { token: string } | { token: null }

/** The `ResetLink` of a query string (`window.location.search`): a non-empty `token` and no `error`, or none. */
export function readResetLink(search: string): ResetLink {
  const query = new URLSearchParams(search)
  const token = query.get('token')
  return token && !query.has('error') ? { token } : { token: null }
}

/**
 * `href` without the reset link's `token` and `error`, as a path (pathname, the remaining query and the hash), for
 * `history.replaceState`: the token leaves the address bar, and the history entry, once the page has read it.
 */
export function withoutResetLink(href: string): string {
  const url = new URL(href)
  url.searchParams.delete('token')
  url.searchParams.delete('error')
  return `${url.pathname}${url.search}${url.hash}`
}
