import { proxyAuthRequest } from '@tc96/auth-actions/server'
import { serverEnv } from '../../../server/env'

/**
 * The server handler of the admin's `/api/auth/*` route: forwards the request to the api's Better Auth, so its
 * `Set-Cookie` lands on the admin's own origin and the api URL never reaches the browser. One handler for every
 * method (sign-out is a `POST`, the session read a `GET`).
 */
export const proxyToApi = ({ request }: { request: Request }) => proxyAuthRequest(request, serverEnv().API_URL)
