import { createServerFn } from '@tanstack/react-start'
import { getRequest, setResponseHeader } from '@tanstack/react-start/server'
import { z } from 'zod'
import { serverEnv } from '../../../server/env'
import { readSession } from '../api/read-session'
import { returnToCookie } from '../lib/return-to'

/** The input of `getSessionFn`: `returnTo`, the path (with its query) of the page asked for. */
export const sessionInput = z.object({ returnTo: z.string().startsWith('/') })

/**
 * The visitor's session, for the private routes' `beforeLoad`. Without a user, the page asked for is kept in the
 * return-to cookie, never in the URL. The answer depends on the cookie, so it is `no-store`: no cache may keep one
 * visitor's session for another.
 */
export const getSessionFn = createServerFn({ method: 'GET' })
  .validator(sessionInput)
  .handler(async ({ data }) => {
    setResponseHeader('cache-control', 'no-store')
    const { user, signInUrl, returnTo } = await readSession(getRequest(), data.returnTo)
    if (returnTo) {
      const { RETURN_TO_COOKIE_NAME, ADMIN_URL } = serverEnv()
      setResponseHeader('set-cookie', returnToCookie(RETURN_TO_COOKIE_NAME, returnTo, ADMIN_URL))
    }
    return { user, signInUrl }
  })
