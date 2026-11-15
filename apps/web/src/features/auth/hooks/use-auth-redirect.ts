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
  // Read from `window` during render, on purpose, so it differs between the build (no window: the admin home) and the
  // browser (the ?redirect= asked). NEVER render `target` (no text, no `href`, no attribute): the build's HTML would
  // then differ from the first render in the browser and hydration would fail. Hand it only to an effect or a handler;
  // what is rendered goes through `carry`. test/auth-pages.test.tsx pins it (the HTML is the same with and without a
  // ?redirect=, and hydration logs no mismatch).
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
