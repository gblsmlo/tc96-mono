import { redirect } from '@tanstack/react-router'
import type { User } from '@tc96/users/contract'

/**
 * What the guard needs: the signed-in user, or `null`, and the web's sign-in. Without a user, `returnTo` is the page
 * asked for, which `getSessionFn` keeps in the return-to cookie instead of the URL.
 */
export type SessionState = { user: User | null; signInUrl: string; returnTo?: string }

/**
 * The guard of the private routes: without a user, throws a redirect to the web's sign-in, which comes back to the
 * page asked for; with one, answers the route context `{ user, signInUrl }` (sign-out leaves for `signInUrl`).
 * A pure function, so the route's `beforeLoad` only reads the session and passes it here.
 */
export function requireSession({ user, signInUrl }: SessionState) {
  if (!user) throw redirect({ href: signInUrl })
  return { user, signInUrl }
}
