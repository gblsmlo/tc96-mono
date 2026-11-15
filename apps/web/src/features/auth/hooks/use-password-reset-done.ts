import { useEffect, useState } from 'react'
import { hasPasswordResetDone, withoutPasswordResetDone } from '../lib/password-reset-links'

/**
 * Whether `/sign-in` was opened by `/reset-password` after a new password was set (`?reset=done`), so the page says
 * so. Read in an effect, after hydration (the build's HTML has no URL); the flag then leaves the address bar, so a
 * reload does not say it again. Only a flag found sets the state, so the second setup of StrictMode, which finds the URL
 * already cleaned, keeps it.
 */
export function usePasswordResetDone(): boolean {
  const [done, setDone] = useState(false)
  useEffect(() => {
    if (!hasPasswordResetDone(window.location.search)) return
    setDone(true)
    window.history.replaceState(window.history.state, '', withoutPasswordResetDone(window.location.href))
  }, [])
  return done
}
