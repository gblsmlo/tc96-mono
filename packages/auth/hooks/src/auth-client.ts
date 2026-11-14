import { createAuthClient } from 'better-auth/react'

/**
 * The Better Auth React client, created in one place: `createAuthClient({ baseURL })` from `better-auth/react`,
 * re-exported as is. Its result satisfies `AuthClient` of `@tc96/auth-actions` (test/auth-client.test.ts proves
 * it) and carries `useSession`, which `useSession` and `useRedirectSignedIn` read.
 */
export { createAuthClient }

/** The client `createAuthClient` returns. */
export type AuthReactClient = ReturnType<typeof createAuthClient>
