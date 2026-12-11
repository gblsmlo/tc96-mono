import { describe, expect, test } from 'bun:test'
import { clearReturnToCookie, readReturnTo, returnToCookie } from '../src/features/auth/lib/return-to.server'

const ADMIN = 'http://admin.test:4000'
const RETURN_TO_COOKIE = 'acme_return_to'
const page = `${ADMIN}/users?limit=5&offset=0`
const cookieOf = (setCookie: string) => setCookie.split(';')[0] ?? ''

describe('the return-to cookie', () => {
  test('keeps the page HttpOnly, SameSite=Lax, on every path, for ten minutes', () => {
    const setCookie = returnToCookie(RETURN_TO_COOKIE, page, ADMIN)
    expect(setCookie).toBe(
      `${RETURN_TO_COOKIE}=${encodeURIComponent(page)}; Max-Age=600; Path=/; HttpOnly; SameSite=Lax`,
    )
  })

  test('is Secure when the admin is served over https', () => {
    expect(returnToCookie(RETURN_TO_COOKIE, 'https://admin.example/users', 'https://admin.example')).toEndWith(
      '; Secure',
    )
    expect(clearReturnToCookie(RETURN_TO_COOKIE, 'https://admin.example')).toEndWith('; Secure')
  })

  test('is dropped with Max-Age=0', () => {
    expect(clearReturnToCookie(RETURN_TO_COOKIE, ADMIN)).toBe(
      `${RETURN_TO_COOKIE}=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax`,
    )
  })

  test('reads back the page it kept, among other cookies', () => {
    const header = `better-auth.session_token=abc; ${cookieOf(returnToCookie(RETURN_TO_COOKIE, page, ADMIN))}; other=1`
    expect(readReturnTo(RETURN_TO_COOKIE, header, ADMIN)).toBe(page)
  })

  test("reads only the cookie of its own name: another project's on the same host is not its page", () => {
    const other = cookieOf(returnToCookie('tc96_return_to', page, ADMIN))
    expect(readReturnTo(RETURN_TO_COOKIE, other, ADMIN)).toBeNull()
  })

  test('answers null without the cookie, for the home, or for a value it cannot decode', () => {
    expect(readReturnTo(RETURN_TO_COOKIE, undefined, ADMIN)).toBeNull()
    expect(readReturnTo(RETURN_TO_COOKIE, 'other=1', ADMIN)).toBeNull()
    expect(
      readReturnTo(RETURN_TO_COOKIE, cookieOf(returnToCookie(RETURN_TO_COOKIE, `${ADMIN}/`, ADMIN)), ADMIN),
    ).toBeNull()
    expect(readReturnTo(RETURN_TO_COOKIE, `${RETURN_TO_COOKIE}=%E0%A4%A`, ADMIN)).toBeNull()
  })

  test('a cookie the visitor wrote to another host falls back to the home', () => {
    for (const value of ['https://evil.example/', '//evil.example', '/\\evil.example', '/%2e%2e%2f%2fevil'])
      expect({
        value,
        read: readReturnTo(RETURN_TO_COOKIE, `${RETURN_TO_COOKIE}=${encodeURIComponent(value)}`, ADMIN),
      }).toEqual({
        value,
        read: null,
      })
  })
})
