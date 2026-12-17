import { describe, expect, expectTypeOf, test } from 'bun:test'
import type { AuthClient, InvitationClient } from '@tc96/auth-actions'
import { type AuthReactClient, createAuthClient } from '../src/auth-client'
import type { SignedInSession } from '../src/use-redirect-signed-in'
import type { SessionClient } from '../src/use-session'

describe('createAuthClient', () => {
  // tsc --noEmit (the typecheck step) is what checks these; at runtime expectTypeOf is a no-op.
  test('AuthReactClient satisfies AuthClient of actions and the session client of the hooks', () => {
    expectTypeOf<AuthReactClient>().toExtend<AuthClient>()
    expectTypeOf<AuthReactClient>().toExtend<InvitationClient>()
    expectTypeOf<AuthReactClient>().toExtend<SessionClient<SignedInSession>>()
    expectTypeOf(createAuthClient({ baseURL: 'http://api.internal:3001' })).toExtend<AuthClient>()
  })

  test('is the client of better-auth/react, with the calls the actions and hooks use', () => {
    const client = createAuthClient({ baseURL: 'http://api.internal:3001' })
    expect(typeof client.signIn.email).toBe('function')
    expect(typeof client.signUp.email).toBe('function')
    expect(typeof client.signOut).toBe('function')
    expect(typeof client.requestPasswordReset).toBe('function')
    expect(typeof client.resetPassword).toBe('function')
    expect(typeof client.useSession).toBe('function')
  })

  test('carries the organization plugin: an invitation is read, accepted and rejected through it', () => {
    const client = createAuthClient({ baseURL: 'http://api.internal:3001' })
    expect(typeof client.organization.getInvitation).toBe('function')
    expect(typeof client.organization.acceptInvitation).toBe('function')
    expect(typeof client.organization.rejectInvitation).toBe('function')
  })
})
