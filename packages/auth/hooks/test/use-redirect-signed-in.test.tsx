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

// The redirect waits one task (a cancellable timer, ADR-0009): a test lets that task run before it counts the calls.
const nextTask = () => new Promise((resolve) => setTimeout(resolve, 0))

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
  test('with a session, redirects to the url once and returns true, though StrictMode runs the effect twice', async () => {
    const { result } = renderHook(() =>
      useRedirectSignedIn(fakeAuthClient(undefined, { data: USER, isPending: false }), ADMIN),
    )
    await nextTask()

    expect(assign).toHaveBeenCalledTimes(1)
    expect(assign).toHaveBeenCalledWith(ADMIN)
    expect(result.current).toBe(true)
  })

  test('without a session, does not redirect and returns false', async () => {
    const { result } = renderHook(() =>
      useRedirectSignedIn(fakeAuthClient(undefined, { data: null, isPending: false }), ADMIN),
    )
    await nextTask()

    expect(assign).not.toHaveBeenCalled()
    expect(result.current).toBe(false)
  })

  test('while the session is pending, does not redirect and returns true', async () => {
    const { result } = renderHook(() =>
      useRedirectSignedIn(fakeAuthClient(undefined, { data: null, isPending: true }), ADMIN),
    )
    await nextTask()

    expect(assign).not.toHaveBeenCalled()
    expect(result.current).toBe(true)
  })

  test('redirects once the session arrives, and not again on a re-render', async () => {
    let session: { data: unknown; isPending: boolean } = { data: null, isPending: true }
    const client = { useSession: () => session }
    const { result, rerender } = renderHook(() => useRedirectSignedIn(client, ADMIN))
    await nextTask()
    expect(assign).not.toHaveBeenCalled()

    session = { data: USER, isPending: false }
    rerender()
    await nextTask()
    expect(assign).toHaveBeenCalledTimes(1)
    expect(result.current).toBe(true)

    session = { data: { ...USER }, isPending: false }
    rerender()
    await nextTask()
    expect(assign).toHaveBeenCalledTimes(1)
  })

  test('when the url changes before the redirect runs, redirects once, to the new url', async () => {
    const OTHER = 'http://localhost:4000/dashboard'
    const client = fakeAuthClient(undefined, { data: USER, isPending: false })
    const { rerender } = renderHook(({ url }) => useRedirectSignedIn(client, url), { initialProps: { url: ADMIN } })
    rerender({ url: OTHER })
    await nextTask()

    expect(assign).toHaveBeenCalledTimes(1)
    expect(assign).toHaveBeenCalledWith(OTHER)
  })

  test('when the session goes away before the redirect runs, does not redirect', async () => {
    let session: { data: unknown; isPending: boolean } = { data: USER, isPending: false }
    const client = { useSession: () => session }
    const { result, rerender } = renderHook(() => useRedirectSignedIn(client, ADMIN))
    session = { data: null, isPending: false }
    rerender()
    await nextTask()

    expect(assign).not.toHaveBeenCalled()
    expect(result.current).toBe(false)
  })

  test('does not redirect when it unmounts before the redirect runs', async () => {
    const { unmount } = renderHook(() =>
      useRedirectSignedIn(fakeAuthClient(undefined, { data: USER, isPending: false }), ADMIN),
    )
    unmount()
    await nextTask()

    expect(assign).not.toHaveBeenCalled()
  })
})
