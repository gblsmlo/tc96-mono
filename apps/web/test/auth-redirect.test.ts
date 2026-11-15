import { describe, expect, test } from 'bun:test'
import { env } from '../src/env'
import { authRedirect } from '../src/features/auth/lib/auth-redirect'

// PUBLIC_ADMIN_URL of .env.test; the rule itself is `safeRedirect` of @tc96/auth-actions, tested there case by case.
const ADMIN = env.PUBLIC_ADMIN_URL
const HOME = `${ADMIN}/`
const search = (redirect: string) => `?${new URLSearchParams({ redirect })}`

describe('authRedirect', () => {
  test('without ?redirect=, the target is the admin home and nothing is carried', () => {
    for (const query of ['', '?', '?redirect=', '?other=1'])
      expect({ query, redirect: authRedirect(query, ADMIN) }).toEqual({ query, redirect: { target: HOME, carry: '' } })
  })

  test('takes /users and <PUBLIC_ADMIN_URL>/users, and carries them as an absolute admin URL', () => {
    for (const redirect of ['/users', `${ADMIN}/users`]) {
      const { target, carry } = authRedirect(search(redirect), ADMIN)
      expect(target).toBe(`${ADMIN}/users`)
      expect(new URLSearchParams(carry).get('redirect')).toBe(`${ADMIN}/users`)
    }
  })

  test('keeps the query of the admin page the admin sent, as loginUrl encodes it', () => {
    const asked = `${ADMIN}/users?limit=20&offset=0`
    const query = new URL(`http://web.test/sign-in?${new URLSearchParams({ redirect: asked })}`).search
    expect(authRedirect(query, ADMIN)).toEqual({ target: asked, carry: search(asked) })
  })

  test('refuses another host or scheme, falling back to PUBLIC_ADMIN_URL, and carries nothing', () => {
    const refused = [
      '//evil.example',
      'https://evil.example',
      '/\\evil.example',
      'javascript:alert(1)',
      'data:text/html,hi',
      '/..//evil',
      '/%2e%2e%2f%2fevil',
      '/%252F%252Fevil',
      `${ADMIN}@evil.example`,
    ]
    for (const redirect of refused)
      expect({ redirect, result: authRedirect(search(redirect), ADMIN) }).toEqual({
        redirect,
        result: { target: HOME, carry: '' },
      })
  })
})
