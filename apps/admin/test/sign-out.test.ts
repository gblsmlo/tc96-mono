import { describe, expect, mock, test } from 'bun:test'
import type { AuthFetch } from '@tc96/auth-actions'
import { signOutAndLeave } from '../src/features/auth'

// Sign-out from the admin: through its own /api/auth proxy, then away to the web's sign-in. That the api ends the
// session on this request is proven in apps/api/test/auth.test.ts.

const signInUrl = 'http://web.test:3000/sign-in?redirect=http%3A%2F%2Fadmin.test%3A4000%2Fusers'

describe('signOutAndLeave', () => {
  test('posts the sign-out to the admin proxy, then leaves for the sign-in URL', async () => {
    const fetch = mock<AuthFetch>(async () => Response.json({ success: true }))
    const leave = mock((_url: string) => {})

    await signOutAndLeave(signInUrl, { fetch, leave })

    expect(fetch).toHaveBeenCalledTimes(1)
    const [input, init] = fetch.mock.calls[0] ?? []
    expect(String(input)).toBe('/api/auth/sign-out')
    expect(init?.method).toBe('POST')
    expect(leave).toHaveBeenCalledWith(signInUrl)
  })

  test('a failed sign-out throws and stays: the session is still there', async () => {
    const fetch = mock<AuthFetch>(async () => new Response('nope', { status: 500 }))
    const leave = mock((_url: string) => {})

    await expect(signOutAndLeave(signInUrl, { fetch, leave })).rejects.toThrow('sign-out failed with 500')
    expect(leave).not.toHaveBeenCalled()
  })
})
