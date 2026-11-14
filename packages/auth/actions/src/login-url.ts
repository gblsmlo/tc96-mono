/**
 * The web's login page, for a server or an app without a session to send the visitor to: `path` on `webUrl`
 * (`/sign-in` by default), with `returnTo` in `?redirect=` when given, for the web to come back after signing in.
 */
export function loginUrl(
  webUrl: string,
  { returnTo, path = '/sign-in' }: { returnTo?: string; path?: string } = {},
): string {
  const url = new URL(path, webUrl)
  if (returnTo) url.searchParams.set('redirect', returnTo)
  return url.href
}
