import { z } from 'zod'

/**
 * The server env of auth, as a zod 4 shape: the consumer spreads it into its own `createEnv({ ...authEnv })`, so a
 * missing or malformed value fails at boot, not on the first sign-in.
 */
export const authEnv = {
  /** At least 32 characters of high entropy: `openssl rand -base64 32`. Becomes `createAuth`'s `secret`. */
  BETTER_AUTH_SECRET: z.string().min(32),
  /** The api's own origin, where `/api/auth/*` is served. Becomes `createAuth`'s `baseURL`. */
  BETTER_AUTH_URL: z.url(),
  /** The web app's origin, allowed to call `/api/auth/*` with credentials. Goes into `trustedOrigins`. */
  WEB_URL: z.url(),
}

// The client env (`authClientEnv`) lives in the isomorphic entry `@tc96/auth-schemas/env` (T49 of CORE-04): a
// client app reads it without depending on this server sdk.
