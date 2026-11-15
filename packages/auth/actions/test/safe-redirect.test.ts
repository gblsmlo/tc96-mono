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

  test('a value longer than 4096 characters falls back to the home', () => {
    const fits = `/${'a'.repeat(4095)}`
    expect(safeRedirect(fits, ADMIN)).toBe(`${ADMIN}${fits}`)
    expect(safeRedirect(`/${'a'.repeat(4096)}`, ADMIN)).toBe(HOME)
  })

  test('a value still changing after four decodings falls back to the home', () => {
    // `A` encoded as `%41`, then its `%` encoded again: four decodings reach `/usersA`, five do not.
    expect(safeRedirect('/users%25252541', ADMIN)).toBe(`${ADMIN}/users%25252541`)
    expect(safeRedirect('/users%2525252541', ADMIN)).toBe(HOME)
  })
})
