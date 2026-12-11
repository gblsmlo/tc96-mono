import { safeRedirect } from '@tc96/auth-actions/server'

/**
 * The page a visitor without a session asked for, kept by the admin itself while the visitor signs in on the web, so
 * no URL, history entry, access log or `Referer` carries it. `HttpOnly`, `SameSite=Lax` and ten minutes long. Its name
 * is `RETURN_TO_COOKIE_NAME`, each project's own.
 */
const RETURN_TO_MAX_AGE_SECONDS = 600

const cookieAttributes = (adminUrl: string, maxAge: number) => [
  `Max-Age=${maxAge}`,
  'Path=/',
  'HttpOnly',
  'SameSite=Lax',
  ...(adminUrl.startsWith('https:') ? ['Secure'] : []),
]

/** The `Set-Cookie` value that keeps `returnTo` (an absolute admin URL from `absoluteReturnTo`). */
export const returnToCookie = (name: string, returnTo: string, adminUrl: string): string =>
  [`${name}=${encodeURIComponent(returnTo)}`, ...cookieAttributes(adminUrl, RETURN_TO_MAX_AGE_SECONDS)].join('; ')

/** The `Set-Cookie` value that drops the cookie: it is read once. */
export const clearReturnToCookie = (name: string, adminUrl: string): string =>
  [`${name}=`, ...cookieAttributes(adminUrl, 0)].join('; ')

/**
 * The page kept in the `Cookie` header, through `safeRedirect` again (a cookie is client input too), or `null` when
 * there is none, it is unreadable, or it is the admin's home.
 */
export function readReturnTo(name: string, cookieHeader: string | null | undefined, adminUrl: string): string | null {
  const raw = cookieHeader
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`))
    ?.slice(name.length + 1)
  if (!raw) return null
  let value: string
  try {
    value = decodeURIComponent(raw)
  } catch {
    return null
  }
  const target = safeRedirect(value, adminUrl)
  return target === safeRedirect(null, adminUrl) ? null : target
}

/** Longer than any page of the admin needs; a longer `returnTo` falls back to the home. */
const MAX_RETURN_TO_LENGTH = 2048

/**
 * `returnTo` made absolute on the admin's configured origin (`ADMIN_URL`), never on the request's `Host` or
 * `X-Forwarded-*`, which the client controls. Only the path is kept, as it was asked (still encoded).
 *
 * Falls back to the admin's home (`ADMIN_URL/`) when the path is longer than 2048 characters or does not start with
 * `/`. The rest is `safeRedirect` of `@tc96/auth-actions`, the same rule `readReturnTo` applies when it reads the cookie
 * back: a control character or `\`, or a path any of whose percent-decoded forms (decoded until it stops changing, at
 * most 4 times) resolves to another origin or to a pathname that starts with `//` or holds `\`, comes back home. So
 * `//evil`, `/\evil`, `/<tab>/evil`, `/..//evil` (its pathname normalises to `//evil`), `/%2e%2e%2f%2fevil` and the
 * double-encoded `/%252F%252Fevil` all come back home: no reader that decodes the URL again can find another host.
 */
export function absoluteReturnTo(returnTo: string, adminUrl: string): string {
  if (returnTo.length > MAX_RETURN_TO_LENGTH || !returnTo.startsWith('/')) return safeRedirect(null, adminUrl)
  return safeRedirect(returnTo, adminUrl)
}
