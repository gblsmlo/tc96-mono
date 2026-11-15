/** The web's page that sets a new password: the reset link of the email ends here, with `?token=`. */
export const RESET_PASSWORD_PATH = '/reset-password'

/** The query flag `/reset-password` sends to `/sign-in` once the new password is set, for the sign-in to say so. */
export const PASSWORD_RESET_DONE = 'reset'
const PASSWORD_RESET_DONE_VALUE = 'done'

/** Where the sign-in page goes after a successful reset: `/sign-in?reset=done`. */
export const signInAfterReset = `/sign-in?${new URLSearchParams({ [PASSWORD_RESET_DONE]: PASSWORD_RESET_DONE_VALUE })}`

/**
 * The absolute URL of `/reset-password` on `origin` (the web's own, `window.location.origin`): the `redirectTo` of the
 * reset request, which Better Auth checks against its `trustedOrigins` (the api's `WEB_URL`).
 */
export const resetPasswordUrl = (origin: string): string => new URL(RESET_PASSWORD_PATH, origin).href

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

/** Whether a query string (`window.location.search`) carries the `?reset=done` of `signInAfterReset`. */
export const hasPasswordResetDone = (search: string): boolean =>
  new URLSearchParams(search).get(PASSWORD_RESET_DONE) === PASSWORD_RESET_DONE_VALUE

/** `href` without `?reset=`, as a path, for `history.replaceState`: a reload does not say it again. */
export function withoutPasswordResetDone(href: string): string {
  const url = new URL(href)
  url.searchParams.delete(PASSWORD_RESET_DONE)
  return `${url.pathname}${url.search}${url.hash}`
}
