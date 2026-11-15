import { describe, expect, test } from 'bun:test'
import {
  hasPasswordResetDone,
  readResetLink,
  resetPasswordUrl,
  signInAfterReset,
  withoutPasswordResetDone,
  withoutResetLink,
} from '../src/features/auth/lib/password-reset-links'

describe('the password reset links of the web', () => {
  test('resetPasswordUrl is the absolute /reset-password on the given origin', () => {
    expect(resetPasswordUrl('http://web.test:3000')).toBe('http://web.test:3000/reset-password')
    expect(resetPasswordUrl('https://example.com/')).toBe('https://example.com/reset-password')
  })

  test('readResetLink takes a non-empty token, and nothing when the link carries an error or no token', () => {
    expect(readResetLink('?token=abc')).toEqual({ token: 'abc' })
    expect(readResetLink('?token=a%2Bb&x=1')).toEqual({ token: 'a+b' })
    expect(readResetLink('')).toEqual({ token: null })
    expect(readResetLink('?token=')).toEqual({ token: null })
    expect(readResetLink('?error=INVALID_TOKEN')).toEqual({ token: null })
    expect(readResetLink('?token=abc&error=INVALID_TOKEN')).toEqual({ token: null })
  })

  test('withoutResetLink drops token and error, and keeps the path, the other params and the hash', () => {
    expect(withoutResetLink('http://web.test/reset-password?token=abc')).toBe('/reset-password')
    expect(withoutResetLink('http://web.test/reset-password?error=INVALID_TOKEN')).toBe('/reset-password')
    expect(withoutResetLink('http://web.test/reset-password?x=1&token=abc#h')).toBe('/reset-password?x=1#h')
  })

  test('the sign-in after a reset carries ?reset=done, which hasPasswordResetDone reads and withoutPasswordResetDone drops', () => {
    expect(signInAfterReset).toBe('/sign-in?reset=done')
    expect(hasPasswordResetDone('?reset=done')).toBe(true)
    expect(hasPasswordResetDone('?redirect=x&reset=done')).toBe(true)
    expect(hasPasswordResetDone('?reset=1')).toBe(false)
    expect(hasPasswordResetDone('')).toBe(false)
    expect(withoutPasswordResetDone('http://web.test/sign-in?reset=done')).toBe('/sign-in')
    expect(withoutPasswordResetDone('http://web.test/sign-in?reset=done&redirect=%2Fx')).toBe('/sign-in?redirect=%2Fx')
  })
})
