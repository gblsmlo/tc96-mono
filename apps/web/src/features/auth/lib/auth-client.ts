import { createAuthClient } from '@tc96/core-auth-hooks'

/**
 * Calls the api's /api/auth/* directly from the browser, with the session cookie. The api must
 * allow this app's origin through CORS and `trustedOrigins` for it to work cross-origin.
 */
export const authClient = createAuthClient({ baseURL: import.meta.env.PUBLIC_API_URL })
