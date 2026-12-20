import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { sessionOfRequest, signOutOfRequest, takeReturnTo } from './auth.server'

/** The input of `getSessionFn`: `returnTo`, the path (with its query) of the page asked for. */
export const sessionInput = z.strictObject({ returnTo: z.string().startsWith('/') })

/** The visitor's session, for the private routes' `beforeLoad`. */
export const getSessionFn = createServerFn({ method: 'GET' })
  .validator(sessionInput)
  .handler(async ({ data }) => sessionOfRequest(data.returnTo))

/**
 * Signs the visitor out from the browser: the admin's server ends the session on the api and sends back the
 * `Set-Cookie` values that clear it. The browser never learns the api's address, and the api's CORS keeps admitting
 * the web only. A failure throws to the caller, which stays on the page.
 */
export const signOutFn = createServerFn({ method: 'POST' }).handler(async () => signOutOfRequest())

/** The page the return-to cookie kept, read once, for the admin's home. */
export const takeReturnToFn = createServerFn({ method: 'GET' }).handler(async () => takeReturnTo())
