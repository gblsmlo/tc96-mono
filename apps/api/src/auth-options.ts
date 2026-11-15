import type { AuthOptions } from '@tc96/auth-config'

/** The keys of the api's env that configure Better Auth. */
export type AuthEnv = {
  BETTER_AUTH_SECRET: string
  BETTER_AUTH_URL: string
  WEB_URL: string
  ADMIN_URL?: string
  AUTH_COOKIE_DOMAIN?: string
}

/**
 * The options of `createAuth`, but the schema, read from the api's env:
 *
 * - `trustedOrigins`: the web, which signs in straight against the api, and the admin when set, whose `/api/auth/*`
 *   proxy forwards the browser's `Origin` (Better Auth refuses a cookie-carrying POST, as sign-out, from an origin it
 *   does not trust).
 * - `cookieDomain`: the parent domain web, admin and api share in production (`example.com`), so the session cookie
 *   reaches every subdomain. Unset in development: the cookie is host-only on `localhost`, which ignores the port.
 */
export const authOptionsFrom = (env: AuthEnv): Omit<AuthOptions, 'schema'> => ({
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  trustedOrigins: env.ADMIN_URL ? [env.WEB_URL, env.ADMIN_URL] : [env.WEB_URL],
  ...(env.AUTH_COOKIE_DOMAIN && { cookieDomain: env.AUTH_COOKIE_DOMAIN }),
})
