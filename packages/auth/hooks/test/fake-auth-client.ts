import { mock } from 'bun:test'
import type { AuthClient, AuthClientResponse } from '@tc96/auth-actions'
import type { SignedInSession } from '../src/use-redirect-signed-in'
import type { SessionClient } from '../src/use-session'

/**
 * A Better Auth client double: each call records its input and resolves to `response` (`{ error: null }` by default),
 * and `useSession` answers `session`. Built per test, so no call leaks into the next one.
 */
export const fakeAuthClient = (
  response: AuthClientResponse = { error: null },
  session: SignedInSession = { data: null, isPending: false },
) => {
  const client = {
    signIn: { email: mock(async (_input: { email: string; password: string }) => response) },
    signUp: { email: mock(async (_input: { name: string; email: string; password: string }) => response) },
    signOut: mock(async () => response),
    getSession: mock(async () => ({ data: session.data, error: null })),
    useSession: mock(() => session),
  } satisfies AuthClient & SessionClient<SignedInSession>
  return client
}
