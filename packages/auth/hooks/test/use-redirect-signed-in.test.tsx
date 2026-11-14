import { afterEach, beforeEach, describe, expect, type Mock, spyOn, test } from 'bun:test'
import { renderHook } from '@testing-library/react'
import { useRedirectSignedIn } from '../src/use-redirect-signed-in'
import { useSession } from '../src/use-session'
import { fakeAuthClient } from './fake-auth-client'

// redirectTo (actions) leaves through window.location.assign: the spy keeps happy-dom from navigating.
let assign: Mock<Location['assign']>

beforeEach(() => {
  assign = spyOn(window.location, 'assign').mockImplementation(() => {})
})

afterEach(() => {
  assign.mockRestore()
})

const ADMIN = 'http://localhost:4000/'
const USER = { user: { id: '1', email: 'ana@example.com' }, session: { id: 's' } }

describe('useSession', () => {
  test('reads client.useSession()', () => {
    const session = { data: USER, isPending: false }
    const client = fakeAuthClient(undefined, session)
    const { result } = renderHook(() => useSession(client))

    expect(result.current).toBe(session)
    expect(client.useSession).toHaveBeenCalled()
  })
})

describe('useRedirectSignedIn', () => {
  test('with a session, redirects to the url and returns true', () => {
    const { result } = renderHook(() =>
      useRedirectSignedIn(fakeAuthClient(undefined, { data: USER, isPending: false }), ADMIN),
    )

    expect(assign).toHaveBeenCalledTimes(1)
    expect(assign).toHaveBeenCalledWith(ADMIN)
    expect(result.current).toBe(true)
  })

  test('without a session, does not redirect and returns false', () => {
    const { result } = renderHook(() =>
      useRedirectSignedIn(fakeAuthClient(undefined, { data: null, isPending: false }), ADMIN),
    )

    expect(assign).not.toHaveBeenCalled()
    expect(result.current).toBe(false)
  })

  test('while the session is pending, does not redirect and returns true', () => {
    const { result } = renderHook(() =>
      useRedirectSignedIn(fakeAuthClient(undefined, { data: null, isPending: true }), ADMIN),
    )

    expect(assign).not.toHaveBeenCalled()
    expect(result.current).toBe(true)
  })

  test('redirects once the session arrives, and not again on a re-render', () => {
    let session: { data: unknown; isPending: boolean } = { data: null, isPending: true }
    const client = { useSession: () => session }
    const { result, rerender } = renderHook(() => useRedirectSignedIn(client, ADMIN))
    expect(assign).not.toHaveBeenCalled()

    session = { data: USER, isPending: false }
    rerender()
    expect(assign).toHaveBeenCalledTimes(1)
    expect(result.current).toBe(true)

    session = { data: { ...USER }, isPending: false }
    rerender()
    expect(assign).toHaveBeenCalledTimes(1)
  })
})
