import { useEffect, useState } from 'react'
import { env } from '../../../env'
import { type AuthRedirect, authRedirect } from '../lib/auth-redirect'

/**
 * The redirect of the current auth page (`authRedirect` of `window.location.search` on `PUBLIC_ADMIN_URL`).
 *
 * The page renders at build time too (`client:load` on a static site), where there is no `window`, and React hydrates
 * the build's HTML with the first render in the browser, so the two must render the same:
 * - `target` is read from the browser on every render (the admin's home at build time). It is never rendered, only
 *   handed to `useRedirectSignedIn`'s effect and to `onSuccess`, so the first render in the browser already has it and
 *   the redirect never goes to the home first;
 * - `carry` is rendered (the `href` of the footer link), so it starts as the build rendered it (`''`) and takes the
 *   query in an effect, after hydration.
 */
export function useAuthRedirect(): AuthRedirect {
  const target =
    typeof window === 'undefined'
      ? authRedirect('', env.PUBLIC_ADMIN_URL).target
      : authRedirect(window.location.search, env.PUBLIC_ADMIN_URL).target
  const [carry, setCarry] = useState('')
  useEffect(() => {
    setCarry(authRedirect(window.location.search, env.PUBLIC_ADMIN_URL).carry)
  }, [])
  return { target, carry }
}
