import type { AuthOptions } from '@tc96/auth-config'
import { z } from 'zod'

/** One DNS label: letters, digits and inner hyphens, 1 to 63 characters. */
const LABEL = '[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?'

/**
 * `AUTH_COOKIE_DOMAIN`: a bare hostname (`example.com`, or `.example.com`), the `Domain` attribute of the session
 * cookie. A scheme, port or path (`https://example.com`, `example.com:443`, `example.com/x`) would produce a `Domain`
 * no browser accepts, so it is refused at boot.
 */
export const cookieDomainSchema = z
  .string()
  .regex(new RegExp(`^\\.?${LABEL}(?:\\.${LABEL})*$`, 'i'), 'a bare hostname, such as example.com')

/** An http(s) URL: `z.url()` alone takes `foo:bar`, whose origin is the string "null". */
export const httpUrlSchema = z.url({ protocol: /^https?$/ })

/**
 * The api's own auth keys, spread into its env after the family's `authEnv`: `WEB_URL` narrowed to http(s), and the
 * deployment choices of this api (not of the auth family), which `authOptionsFrom` reads:
 * - `ADMIN_URL`: the admin's origin, trusted by Better Auth because the admin proxies `/api/auth/*` (sign-out);
 * - `AUTH_COOKIE_DOMAIN`: the parent domain of web, admin and api in production; unset, the cookie is host-only.
 */
export const apiAuthEnv = {
  WEB_URL: httpUrlSchema,
  ADMIN_URL: httpUrlSchema.optional(),
  AUTH_COOKIE_DOMAIN: cookieDomainSchema.optional(),
}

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
 *   does not trust). Better Auth compares origins exactly, so each URL is reduced to its origin: a trailing slash or
 *   a path (`http://localhost:4000/`, `https://example.com/admin`) would otherwise never match.
 * - `cookieDomain`: the parent domain web, admin and api share in production (`example.com`), so the session cookie
 *   reaches every subdomain. Unset in development: the cookie is host-only on `localhost`, which ignores the port.
 */
export const authOptionsFrom = (env: AuthEnv): Omit<AuthOptions, 'schema'> => ({
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  trustedOrigins: [env.WEB_URL, env.ADMIN_URL].flatMap((url) => (url ? [new URL(url).origin] : [])),
  ...(env.AUTH_COOKIE_DOMAIN && { cookieDomain: env.AUTH_COOKIE_DOMAIN }),
})
