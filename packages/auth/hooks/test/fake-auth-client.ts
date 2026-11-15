import { mock } from 'bun:test'
import type { AuthClient, AuthClientResponse, SignUpClientResponse } from '@tc96/auth-actions'
import type { SignedInSession } from '../src/use-redirect-signed-in'
import type { SessionClient } from '../src/use-session'

/**
 * A Better Auth client double: each call records its input and resolves to `response` (`{ error: null }` by default),
 * `signUp.email` to `signUp` when given (`{ data: { token: null }, error: null }` for an account that waits for its
 * email to be verified), and `useSession` answers `session`. Built per test, so no call leaks into the next one.
 */
export const fakeAuthClient = (
  response: AuthClientResponse = { error: null },
  session: SignedInSession = { data: null, isPending: false },
  signUp: SignUpClientResponse = response,
) => {
  const client = {
    signIn: { email: mock(async (_input: { email: string; password: string }) => response) },
    signUp: {
      email: mock(async (_input: { name: string; email: string; password: string; callbackURL?: string }) => signUp),
    },
    signOut: mock(async () => response),
    getSession: mock(async () => ({ data: session.data, error: null })),
    requestPasswordReset: mock(async (_input: { email: string; redirectTo?: string }) => response),
    resetPassword: mock(async (_input: { newPassword: string; token?: string }) => response),
    useSession: mock(() => session),
  } satisfies AuthClient & SessionClient<SignedInSession>
  return client
}
