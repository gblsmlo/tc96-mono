import { createEnv, databaseEnv, logEnv, nodeEnv, serverEnv, traceEnv } from '@tc96/env'
import { z } from 'zod'

// An empty value in a `.env` (`AUTH_COOKIE_DOMAIN=`) means the variable is absent.
const emptyIsAbsent = (value: unknown) => (typeof value === 'string' && value.trim() === '' ? undefined : value)

// A Cloudflare value is trimmed before the storage client sees it: a stray space in a pasted key signs a bad URL.
const cloudflare = z.preprocess(emptyIsAbsent, z.string().trim().optional())

// A trusted origin is an http(s) URL with a concrete host: `javascript:`, `file:` and `data:` give the origin `null`,
// and a wildcard host would trust every subdomain (ADR-0004).
const originUrl = z.url({ protocol: /^https?$/, hostname: /^[^*]+$/ })

/**
 * The api's variables, composed from the shared shapes in `@tc96/env`. Exported as a shape so a test validates any
 * source; `parseEnv` is what the composition root calls, once, at boot.
 *
 * - `WEB_URL` and `ADMIN_URL` are the only origins the api trusts (CORS takes the web's, Better Auth both).
 * - `AUTH_COOKIE_DOMAIN` is a hostname such as `example.com`; absent keeps the session cookie host-only.
 * - `AUTH_PROXY_SECRET` is optional, at least 32 characters when set; it must equal the admin's.
 * - `CLOUDFLARE_*` are optional: without all four the api boots with no storage and file routes answer 503.
 * - `BETTER_AUTH_TRUSTED_ORIGINS` is refused: Better Auth appends it to the trusted list, which would widen
 *   `[WEB_URL, ADMIN_URL]` without anyone reading the code.
 */
export const envShape = {
  ...databaseEnv,
  ...serverEnv,
  ...logEnv,
  ...nodeEnv,
  ...traceEnv,
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.url(),
  WEB_URL: originUrl,
  ADMIN_URL: originUrl,
  AUTH_COOKIE_DOMAIN: z.preprocess(emptyIsAbsent, z.hostname().optional()),
  // The secret the admin sends with the client address it forwards (`x-tc96-client-ip`). Absent, the api never trusts
  // a forwarded address and counts every request under its connecting peer.
  AUTH_PROXY_SECRET: z.preprocess(emptyIsAbsent, z.string().min(32).optional()),
  CLOUDFLARE_ACCOUNT_ID: cloudflare,
  CLOUDFLARE_R2_ACCESS_KEY_ID: cloudflare,
  CLOUDFLARE_R2_SECRET_ACCESS_KEY: cloudflare,
  CLOUDFLARE_R2_BUCKET: cloudflare,
  // The OpenAPI UI loads a CDN script with no SRI, so it is off unless this is `true` (ASVS 14.2.3).
  OPENAPI_UI: z.preprocess(emptyIsAbsent, z.enum(['true', 'false']).default('false')).transform((v) => v === 'true'),
  BETTER_AUTH_TRUSTED_ORIGINS: z
    .string()
    .optional()
    .refine((value) => value === undefined, 'is not accepted: the trusted origins are exactly WEB_URL and ADMIN_URL'),
}

export const parseEnv = (source?: Record<string, string | undefined>) => createEnv(envShape, source)

export type Env = ReturnType<typeof parseEnv>
