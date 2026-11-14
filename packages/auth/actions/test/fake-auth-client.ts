import { mock } from 'bun:test'
import type { AuthClient, AuthClientResponse } from '../src/auth-client'

/**
 * A Better Auth client double: each call records its input and resolves to `response` (`{ error: null }` by default).
 * Built per test, so no call leaks into the next one.
 */
export const fakeAuthClient = (response: AuthClientResponse = { error: null }) => {
  const client = {
    signIn: { email: mock(async (_input: { email: string; password: string }) => response) },
    signUp: { email: mock(async (_input: { name: string; email: string; password: string }) => response) },
    signOut: mock(async () => response),
    getSession: mock(async () => ({ data: null, error: null })),
  } satisfies AuthClient
  return client
}
