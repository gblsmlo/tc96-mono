import { redirectTo } from '@tc96/auth-actions'
import { useEffect, useState } from 'react'
import { signOutFn } from '../functions/auth.functions'

export type SignOutState = 'idle' | 'pending' | 'failed'

type SignOutDeps = { signOut?: () => Promise<unknown>; leave?: (url: string) => void }

/**
 * Signs the visitor out through the admin's server, then leaves for `signInUrl` (the web's sign-in). A failed sign-out
 * throws and stays on the page, since the session is still there. `signOut` and `leave` are the server function and
 * the browser's navigation by default; a test passes doubles.
 */
export async function signOutAndLeave(
  signInUrl: string,
  { signOut = () => signOutFn(), leave = redirectTo }: SignOutDeps = {},
): Promise<void> {
  await signOut()
  leave(signInUrl)
}

/**
 * The sign-out of the admin's account menu: `state` for the button, and `signOut`, which never rejects; a failure
 * becomes `failed`, so the button shows its alert and the visitor can try again.
 */
export function useSignOut(signInUrl: string) {
  const [state, setState] = useState<SignOutState>('idle')

  // Back from the sign-in page, the browser may restore this page from the bfcache as it was left: pending and
  // disabled. A restored page (`persisted`) starts idle again.
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) setState('idle')
    }
    window.addEventListener('pageshow', onPageShow)
    return () => window.removeEventListener('pageshow', onPageShow)
  }, [])

  const run = async () => {
    setState('pending')
    try {
      await signOutAndLeave(signInUrl)
    } catch {
      setState('failed')
    }
  }

  return { state, signOut: run }
}
