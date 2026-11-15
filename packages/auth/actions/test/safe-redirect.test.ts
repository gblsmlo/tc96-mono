import { describe, expect, test } from 'bun:test'
import { safeRedirect } from '../src/safe-redirect'

const ADMIN = 'http://localhost:4000'
const HOME = `${ADMIN}/`

describe('safeRedirect', () => {
  test('takes a path on the app, made absolute on its origin', () => {
    expect(safeRedirect('/users', ADMIN)).toBe(`${ADMIN}/users`)
    expect(safeRedirect('/users?limit=20&offset=0', ADMIN)).toBe(`${ADMIN}/users?limit=20&offset=0`)
    expect(safeRedirect('/users/1#top', `${ADMIN}/some/path`)).toBe(`${ADMIN}/users/1#top`)
  })

  test('takes an absolute URL on the app origin, as the admin sends it in ?redirect=', () => {
    expect(safeRedirect(`${ADMIN}/users`, ADMIN)).toBe(`${ADMIN}/users`)
    expect(safeRedirect(`${ADMIN}/users?page=2`, `${ADMIN}/`)).toBe(`${ADMIN}/users?page=2`)
    expect(safeRedirect('HTTP://LOCALHOST:4000/users', ADMIN)).toBe(`${ADMIN}/users`)
    expect(safeRedirect('https://admin.example.com/users', 'https://admin.example.com')).toBe(
      'https://admin.example.com/users',
    )
  })

  test('keeps an encoded value that stays on the app as it was asked', () => {
    expect(safeRedirect('/users?q=a%20b&next=%2Fusers', ADMIN)).toBe(`${ADMIN}/users?q=a%20b&next=%2Fusers`)
    expect(safeRedirect(`${ADMIN}/users?next=%2F%2Fevil.example`, ADMIN)).toBe(`${ADMIN}/users?next=%2F%2Fevil.example`)
  })

  test('a dot segment that stays on the app is normalised, never left as //', () => {
    const url = new URL(safeRedirect('/users/../users/1', ADMIN))
    expect(url.href).toBe(`${ADMIN}/users/1`)
    expect(url.pathname.startsWith('//')).toBe(false)
  })

  test('nothing to follow falls back to the home', () => {
    for (const value of [null, undefined, '']) expect(safeRedirect(value, ADMIN)).toBe(HOME)
    expect(safeRedirect(null, `${ADMIN}/some/path`)).toBe(HOME)
  })

  test('a value another host could be read from falls back to the home', () => {
    const values = [
      '//evil.example',
      '//evil.example/x',
      'https://evil.example',
      'https://evil.example/users',
      'http://localhost:4001/users',
      'https://localhost:4000/users',
      `${ADMIN}.evil.example/users`,
      `${ADMIN}@evil.example/users`,
      'http://evil.example@localhost:4000/users',
      'http://user:pass@localhost:4000/users',
      '/\\evil.example',
      '/\\evil.example/x',
      `${ADMIN}/\\evil.example`,
      '/\t/evil.example/x',
      '/\n/evil.example/x',
      '\u0000/users',
      '/users\u007f',
      '/..//evil.example',
      '/./..//evil.example',
      `${ADMIN}/..//evil.example`,
      '/%2F%2Fevil.example/x',
      '/%2f/evil.example',
      '/%5Cevil.example',
      '/%2e%2e%2f%2fevil',
      '/%2e%2e%2f%2fevil.example',
      '/%252F%252Fevil',
      '/%252F%252Fevil.example',
      '/%25252F%25252Fevil.example',
      '/%255Cevil.example',
      '/%2509/evil.example',
      `${ADMIN}/%2F%2Fevil.example`,
      `${ADMIN}/%252F%252Fevil.example`,
      '/%E0%A4%A',
      'evil.example',
      'users',
      ' /users',
      'https:evil.example',
      'https:/evil.example',
    ]
    for (const value of values) expect({ value, url: safeRedirect(value, ADMIN) }).toEqual({ value, url: HOME })
  })

  test('a value of another scheme falls back to the home, even one whose origin is the app', () => {
    const values = [
      'javascript:alert(1)',
      'JavaScript:alert(1)',
      'javascript://localhost:4000/%0aalert(1)',
      'data:text/html,<script>alert(1)</script>',
      `blob:${ADMIN}/0b7b6a3e-6f3a-4f0e-9a43-2b1d1f3c1a2b`,
      'ftp://localhost:4000/users',
      'mailto:ana@example.com',
    ]
    // `blob:http://localhost:4000/…` has the origin of the admin: the scheme is what refuses it.
    expect(new URL(values[4] as string).origin).toBe(ADMIN)
    for (const value of values) expect({ value, url: safeRedirect(value, ADMIN) }).toEqual({ value, url: HOME })
  })

  test('a value, or the absolute URL it resolves to, longer than 4096 characters falls back to the home', () => {
    // The answer is `${ADMIN}${path}`: the cap is on it, so a path that fits alone but not with the origin is refused.
    const fits = `/${'a'.repeat(4095 - ADMIN.length)}`
    expect(`${ADMIN}${fits}`).toHaveLength(4096)
    expect(safeRedirect(fits, ADMIN)).toBe(`${ADMIN}${fits}`)
    expect(safeRedirect(`${fits}a`, ADMIN)).toBe(HOME)
    expect(safeRedirect(`/${'a'.repeat(4095)}`, ADMIN)).toBe(HOME)
    expect(safeRedirect(`/${'a'.repeat(4096)}`, ADMIN)).toBe(HOME)
  })

  test('is idempotent: an answer passed back in comes back unchanged, as the web carries it between pages', () => {
    const accepted = [
      '/users',
      '/users?limit=20&offset=0',
      '/users/1#top',
      '/users/../users/1',
      '/users?q=a%20b&next=%2Fusers',
      '/users%25252541',
      `${ADMIN}/users`,
      'HTTP://LOCALHOST:4000/users',
      `/${'a'.repeat(4095 - ADMIN.length)}`,
      `/${'a'.repeat(4095)}`,
      '//evil.example',
      null,
    ]
    for (const value of accepted) {
      const once = safeRedirect(value, ADMIN)
      expect({ value, twice: safeRedirect(once, ADMIN) }).toEqual({ value, twice: once })
    }
  })

  test('a value that starts with //, even on the app host itself, falls back to the home', () => {
    for (const value of ['//localhost:4000/users', '//localhost:4000', '/%2Flocalhost:4000/users'])
      expect({ value, url: safeRedirect(value, ADMIN) }).toEqual({ value, url: HOME })
  })

  test('a control character, raw or percent-encoded, falls back to the home', () => {
    for (const value of [
      '/%00',
      '/users%00',
      '/%0a/evil.example',
      '/users?q=a%0Ab',
      '/%7F',
      `${ADMIN}/%09users`,
      '/%2500',
    ])
      expect({ value, url: safeRedirect(value, ADMIN) }).toEqual({ value, url: HOME })
  })

  test('a value still changing after four decodings falls back to the home', () => {
    // `A` encoded as `%41`, then its `%` encoded again: four decodings reach `/usersA`, five do not.
    expect(safeRedirect('/users%25252541', ADMIN)).toBe(`${ADMIN}/users%25252541`)
    expect(safeRedirect('/users%2525252541', ADMIN)).toBe(HOME)
  })

  test('throws a TypeError when appUrl is not an absolute http(s) URL', () => {
    for (const appUrl of ['foo:bar', 'javascript:alert(1)', 'ftp://localhost:4000', '/admin', 'localhost:4000', ''])
      expect(() => safeRedirect('/users', appUrl)).toThrow(TypeError)
    expect(() => safeRedirect('/users', 'foo:bar')).toThrow('appUrl must be an absolute http(s) URL')
    expect(safeRedirect('/users', 'https://admin.example.com/base/')).toBe('https://admin.example.com/users')
  })
})
