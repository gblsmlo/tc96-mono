import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import type { AuthFetch } from '../src/auth-client'
import { signOutThroughProxy } from '../src/sign-out-through-proxy'

// This package runs its tests without a DOM: the test installs a `window` whose `location.assign` is a spy, to prove
// the sign-out never navigates, and gives back whatever was there before (nothing, under bun test).
const original = Object.getOwnPropertyDescriptor(globalThis, 'window')
const assign = mock((_url: string) => {})

beforeEach(() => {
  assign.mockClear()
  Object.defineProperty(globalThis, 'window', { value: { location: { assign } }, configurable: true, writable: true })
})

afterEach(() => {
  if (original) Object.defineProperty(globalThis, 'window', original)
  else Reflect.deleteProperty(globalThis, 'window')
})

describe('signOutThroughProxy', () => {
  test('POSTs to /api/auth/sign-out by default and resolves without navigating', async () => {
    const fetch = mock<AuthFetch>(async () => Response.json({ success: true }))

    await expect(signOutThroughProxy(undefined, fetch)).resolves.toBeUndefined()

    expect(fetch).toHaveBeenCalledTimes(1)
    expect(fetch).toHaveBeenCalledWith('/api/auth/sign-out', { method: 'POST' })
    expect(assign).not.toHaveBeenCalled()
  })

  test('takes another proxy base', async () => {
    const fetch = mock<AuthFetch>(async () => Response.json({ success: true }))

    await signOutThroughProxy('/auth', fetch)

    expect(fetch).toHaveBeenCalledWith('/auth/sign-out', { method: 'POST' })
    expect(assign).not.toHaveBeenCalled()
  })

  test('throws when the proxy answers a failed status, without navigating', async () => {
    const fetch = mock<AuthFetch>(async () => new Response(null, { status: 502 }))

    await expect(signOutThroughProxy('/api/auth', fetch)).rejects.toThrow(
      'signOutThroughProxy: sign-out failed with 502',
    )
    expect(assign).not.toHaveBeenCalled()
  })
})
