import { redirect } from '@tanstack/react-router'
import type { SessionState } from '../api/read-session'

/**
 * The guard of the private routes: without a user, throws a redirect to the web's sign-in, which comes back to the
 * page asked for; with one, answers the route context `{ user, signInUrl }` (sign-out leaves for `signInUrl`).
 * A pure function, so the route's `beforeLoad` only reads the session and passes it here.
 */
export function requireSession({ user, signInUrl }: SessionState) {
  if (!user) throw redirect({ href: signInUrl })
  return { user, signInUrl }
}
