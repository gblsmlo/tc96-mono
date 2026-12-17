import { organizationClient } from 'better-auth/client/plugins'
import { createAuthClient as createBetterAuthClient } from 'better-auth/react'

/**
 * The Better Auth React client, created in one place: `createAuthClient` of `better-auth/react` on `baseURL`, with
 * the organization plugin's client (`organizationClient`), which reads, accepts and rejects an invitation. Its result
 * satisfies `AuthClient` and `InvitationClient` of `@tc96/auth-actions` (test/auth-client.test.ts proves it) and
 * carries `useSession`, which `useSession`, `useRedirectSignedIn` and `useInvitation` read.
 */
export const createAuthClient = ({ baseURL }: { baseURL: string }) =>
  createBetterAuthClient({ baseURL, plugins: [organizationClient()] })

export type AuthReactClient = ReturnType<typeof createAuthClient>
