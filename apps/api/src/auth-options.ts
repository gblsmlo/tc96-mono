import { type AuthOptions, authEnv, createAuth } from '@tc96/auth-config'
import type { Database } from '@tc96/database'
import * as schema from '@tc96/database/schemas'
import { createSignInAttemptStore } from '@tc96/database/stores'
import type { LogEvent } from '@tc96/observability'
import { z } from 'zod'
import { type DevMailerEnv, devMailer, type MailSenders } from './auth-mailer'

const RESERVED_SCHEMES: ReadonlySet<string> = new Set([
  'about',
  'blob',
  'data',
  'exp',
  'file',
  'ftp',
  'http',
  'https',
  'javascript',
  'mailto',
  'ws',
  'wss',
])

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

/**
 * `AUTH_IP_ADDRESS_HEADERS`: the request headers that carry the client's IP, comma-separated (`x-real-ip`), read by
 * Better Auth's rate limit. Lowercase header names only; an empty list is refused.
 */
export const ipAddressHeadersSchema = z
  .string()
  .transform((value) =>
    value
      .split(',')
      .map((name) => name.trim().toLowerCase())
      .filter((name) => name !== ''),
  )
  .pipe(z.array(z.string().regex(/^[a-z0-9-]+$/, 'a header name, such as x-real-ip')).min(1))

/**
 * `MOBILE_APP_SCHEME`: the URL scheme of the mobile app (`tc96`, which opens `tc96://`), without `://`. A scheme a
 * browser or the system already uses would let a page pass for the app, so it is refused at boot.
 */
export const mobileAppSchemeSchema = z
  .string()
  .regex(/^[a-z][a-z0-9+.-]*$/, 'a URL scheme without "://", such as tc96')
  .refine((scheme) => !RESERVED_SCHEMES.has(scheme), 'a scheme of the app, not one a browser or the system uses')

/** An http(s) URL: `z.url()` alone takes `foo:bar`, whose origin is the string "null". */
export const httpUrlSchema = z.url({ protocol: /^https?$/ })

/**
 * The api's own auth keys, spread into its env after the family's `authEnv`: `WEB_URL` narrowed to http(s), and the
 * deployment choices of this api (not of the auth family), which `authOptionsFrom` reads:
 * - `ADMIN_URL`: the admin's origin, required: with the web's, the only origins the api answers with CORS and accepts
 *   a mutation from (`allowedOriginsFrom`), and trusted by Better Auth because the admin's sign-out forwards the
 *   browser's `Origin`;
 * - `AUTH_COOKIE_DOMAIN`: the parent domain of web, admin and api in production; unset, the cookie is host-only.
 * - `AUTH_IP_ADDRESS_HEADERS`: the header the trusted proxy in front of the api sets with the client's IP, so the
 *   rate limit keeps one bucket per client; never set when the api is reached directly (a client could forge it).
 * - `MOBILE_APP_SCHEME`: the scheme of the mobile app, in a project that has one; unset, no app scheme is trusted.
 */
export const apiAuthEnv = {
  WEB_URL: httpUrlSchema,
  ADMIN_URL: httpUrlSchema,
  AUTH_COOKIE_DOMAIN: cookieDomainSchema.optional(),
  AUTH_IP_ADDRESS_HEADERS: ipAddressHeadersSchema.optional(),
  MOBILE_APP_SCHEME: mobileAppSchemeSchema.optional(),
}

const authEnvShape = { ...authEnv, ...apiAuthEnv }

/** The keys of the api's env that configure Better Auth, as `createEnv` parses them. */
export type AuthEnv = z.infer<z.ZodObject<typeof authEnvShape>>

/**
 * The origins a browser may call the api from: the web, which signs in and reads tasks straight against the api, and
 * the admin, whose sign-out server function forwards the browser's `Origin`. A browser's `Origin` never has a path or
 * a trailing slash, so each URL is reduced to its origin (`http://localhost:4000/`, `https://example.com/admin`
 * would otherwise never match).
 */
export const allowedOriginsFrom = (env: Pick<AuthEnv, 'WEB_URL' | 'ADMIN_URL'>): string[] => [
  ...new Set([env.WEB_URL, env.ADMIN_URL].map((url) => new URL(url).origin)),
]

/**
 * The options of `createAuth`, but the schema, read from the api's env:
 *
 * - `trustedOrigins`: `allowedOriginsFrom(env)`, the same list `crossOriginPolicy` checks in front of every route
 *   (Better Auth also judges the `callbackURL` and `redirectTo` a request carries against it), plus the scheme of the
 *   mobile app when `MOBILE_APP_SCHEME` is set. The scheme stays out of `allowedOriginsFrom`: the app is not a browser.
 * - `cookieDomain`: the parent domain web, admin and api share in production (`example.com`), so the session cookie
 *   reaches every subdomain. Unset in development: the cookie is host-only on `localhost`, which ignores the port.
 */
export const authOptionsFrom = (env: AuthEnv): Omit<AuthOptions, 'schema'> => ({
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  trustedOrigins: [...allowedOriginsFrom(env), ...(env.MOBILE_APP_SCHEME ? [`${env.MOBILE_APP_SCHEME}://`] : [])],
  ...(env.MOBILE_APP_SCHEME && { nativeApp: true }),
  ...(env.AUTH_COOKIE_DOMAIN && { cookieDomain: env.AUTH_COOKIE_DOMAIN }),
  ...(env.AUTH_IP_ADDRESS_HEADERS && { ipAddressHeaders: env.AUTH_IP_ADDRESS_HEADERS }),
})

/** What `composeAuth` reads: the auth keys, `NODE_ENV` and the log mailer's outbox. */
export type ComposeAuthEnv = AuthEnv & DevMailerEnv

/**
 * Better Auth as `src/index.ts` composes it: the options of `authOptionsFrom(env)`, plus the email senders and the
 * failed sign-ins kept in the database (`sign_in_attempts`), so the limit per email holds across restarts and
 * processes. `mail`
 * is where a real provider comes in (`src/index.ts` passes it, see the README); without it, the log mailer outside
 * production, and in production the boot fails (`devMailer`). In production it also warns at boot about what the env
 * leaves unsafe or ignored: no `AUTH_IP_ADDRESS_HEADERS` (one rate-limit bucket for every client) and a
 * `MAIL_OUTBOX_FILE` (never written there). Better Auth's rate limit follows the api's `NODE_ENV`: on in production,
 * even when the variable is unset (the env's default), off outside it.
 */
export const composeAuth = (
  db: Database,
  env: ComposeAuthEnv,
  log: (event: LogEvent) => void,
  mail: MailSenders = devMailer(env, log),
) => {
  if (env.NODE_ENV === 'production') {
    if (!env.AUTH_IP_ADDRESS_HEADERS) {
      log({
        level: 'warn',
        message:
          'AUTH_IP_ADDRESS_HEADERS is unset: unless the api sees a single-valued x-forwarded-for, Better Auth cannot tell clients apart, and every client shares one rate-limit bucket per path (one script can lock everyone out of sign-up and password reset). Set it to the header your trusted proxy sets, never when the api is reached directly.',
      })
    }
    if (env.MAIL_OUTBOX_FILE) {
      log({ level: 'warn', message: 'MAIL_OUTBOX_FILE is ignored in production: the log mailer never runs there.' })
    }
  }
  // The api's NODE_ENV (default `production`), not Better Auth's own reading of `process.env`: with NODE_ENV unset,
  // Better Auth alone would leave its rate limit off in production.
  return createAuth(db, {
    schema,
    ...authOptionsFrom(env),
    rateLimitEnabled: env.NODE_ENV === 'production',
    signInAttempts: createSignInAttemptStore(db),
    ...mail,
  })
}
