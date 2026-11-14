import { redirectTo } from '@tc96/auth-actions'
import { useEffect } from 'react'
import { type SessionClient, useSession } from './use-session'

/** The part of the session `useRedirectSignedIn` reads. */
export type SignedInSession = { data: unknown; isPending: boolean }

/**
 * Sends a visitor who already has a session to `url` (`redirectTo`, a `window.location.assign`), for a sign-in or
 * sign-up page. Returns true while the session is unknown or the redirect runs, so the page can hold its form back.
 */
export function useRedirectSignedIn(client: SessionClient<SignedInSession>, url: string): boolean {
  const { data, isPending } = useSession(client)
  const signedIn = Boolean(data)
  // Navigation is the external system: it runs once the session is known to exist, never during render.
  useEffect(() => {
    if (signedIn) redirectTo(url)
  }, [signedIn, url])
  return isPending || signedIn
}
