import { z } from 'zod'

/**
 * The client env of auth, as a zod 4 shape: what the web app exposes to the browser (the `PUBLIC_` prefix is the
 * Vite/Astro convention for values that reach the bundle). Isomorphic, on zod only, so a client app reads it without
 * depending on the server sdk `@tc96/auth-config` (T49 of CORE-04).
 */
export const authClientEnv = {
  /** The api's own origin: the Better Auth client calls it directly, with the session cookie. */
  PUBLIC_API_URL: z.url(),
  /** The admin's origin: where sign-in and sign-up send the user once the session exists. */
  PUBLIC_ADMIN_URL: z.url(),
}
