import { createServerFn } from '@tanstack/react-start'
import { getRequestHeader, setResponseHeader } from '@tanstack/react-start/server'
import { serverEnv } from '../../../server/env'
import { clearReturnToCookie, readReturnTo } from '../lib/return-to'

/**
 * The page the return-to cookie kept, read once: the cookie is dropped whether it held a page or not. `null` sends the
 * admin's home to its default page.
 */
export const takeReturnToFn = createServerFn({ method: 'GET' }).handler(async () => {
  const { ADMIN_URL, RETURN_TO_COOKIE_NAME } = serverEnv()
  setResponseHeader('cache-control', 'no-store')
  const target = readReturnTo(RETURN_TO_COOKIE_NAME, getRequestHeader('cookie'), ADMIN_URL)
  setResponseHeader('set-cookie', clearReturnToCookie(RETURN_TO_COOKIE_NAME, ADMIN_URL))
  return target
})
