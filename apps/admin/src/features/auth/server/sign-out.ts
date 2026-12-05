import { createServerFn } from '@tanstack/react-start'
import { getRequest, setResponseHeader } from '@tanstack/react-start/server'
import { signOutOnApi } from '../api/sign-out'

/**
 * Signs the visitor out from the browser: the admin's server ends the session on the api and sends back the
 * `Set-Cookie` values that clear it. The browser never learns the api's address, and the api's CORS keeps admitting
 * the web only. A failure throws to the caller, which stays on the page.
 */
export const signOutFn = createServerFn({ method: 'POST' }).handler(async () => {
  setResponseHeader('cache-control', 'no-store')
  const cleared = await signOutOnApi(getRequest())
  if (cleared.length > 0) setResponseHeader('set-cookie', cleared)
})
