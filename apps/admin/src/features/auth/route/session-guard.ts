import type { ParsedLocation } from '@tanstack/react-router'
import { getSessionFn, takeReturnToFn } from '../functions/auth.functions'
import { leaveForHome } from '../lib/leave-for-home'
import { requireSession } from '../lib/require-session'

/**
 * The `beforeLoad` of the private layout (`_authed`), run on the first load and on each navigation: reads the session
 * on the server, sends a visitor without one to the web's sign-in, and answers the route context `{ user, signInUrl }`
 * every private route reads.
 */
export async function authedGuard({ location }: { location: ParsedLocation }) {
  return requireSession(await getSessionFn({ data: { returnTo: location.href } }))
}

/** The `beforeLoad` of the admin's home (`_authed/`): a redirect-only route, to the kept page or the tasks list. */
export async function homeGuard(): Promise<never> {
  return leaveForHome(await takeReturnToFn())
}
