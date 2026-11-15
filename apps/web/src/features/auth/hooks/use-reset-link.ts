import { useEffect, useRef, useState } from 'react'
import { type ResetLink, readResetLink, withoutResetLink } from '../lib/password-reset-links'

/**
 * The reset link `/reset-password` was opened with (`readResetLink` of `window.location.search`), or `undefined` until
 * it has been read.
 *
 * The page renders at build time too, with no URL, and React hydrates that HTML with the first render in the browser,
 * so the link is read in an effect, after hydration: the first render is the same with and without a token. Once read,
 * `token` and `error` leave the address bar with `history.replaceState`: the token stays only in this component's
 * memory, never in a link, a log or the history entry. It is read once per mount (the ref survives the setup, cleanup,
 * setup of StrictMode), because the second read would find the URL already cleaned.
 */
export function useResetLink(): ResetLink | undefined {
  const [link, setLink] = useState<ResetLink>()
  const taken = useRef<ResetLink | null>(null)
  useEffect(() => {
    if (!taken.current) {
      taken.current = readResetLink(window.location.search)
      const clean = withoutResetLink(window.location.href)
      const current = `${window.location.pathname}${window.location.search}${window.location.hash}`
      if (clean !== current) window.history.replaceState(window.history.state, '', clean)
    }
    setLink(taken.current)
  }, [])
  return link
}
