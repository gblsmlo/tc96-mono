import { mock } from 'bun:test'
import type { AuthClient, AuthClientResponse, SignUpClientResponse } from '../src/auth-client'

/**
 * A Better Auth client double: each call records its input and resolves to `response` (`{ error: null }` by default).
 * `signUp.email` resolves to `signUp` when given (`{ data: { token: null }, error: null }` for an account that waits
 * for its email to be verified), else to `response`. Built per test, so no call leaks into the next one.
 */
export const fakeAuthClient = (
  response: AuthClientResponse = { error: null },
  signUp: SignUpClientResponse = response,
) => {
  const client = {
    signIn: { email: mock(async (_input: { email: string; password: string }) => response) },
    signUp: {
      email: mock(async (_input: { name: string; email: string; password: string; callbackURL?: string }) => signUp),
    },
    signOut: mock(async () => response),
    getSession: mock(async () => ({ data: null, error: null })),
    requestPasswordReset: mock(async (_input: { email: string; redirectTo?: string }) => response),
    resetPassword: mock(async (_input: { newPassword: string; token?: string }) => response),
  } satisfies AuthClient
  return client
}
