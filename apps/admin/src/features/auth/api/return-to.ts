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
