import { describe, expect, test } from 'bun:test'
import { clearReturnToCookie, RETURN_TO_COOKIE, readReturnTo, returnToCookie } from '../src/features/auth'

const ADMIN = 'http://admin.test:4000'
const page = `${ADMIN}/users?limit=5&offset=0`
const cookieOf = (setCookie: string) => setCookie.split(';')[0] ?? ''

describe('the return-to cookie', () => {
  test('keeps the page HttpOnly, SameSite=Lax, on every path, for ten minutes', () => {
    const setCookie = returnToCookie(page, ADMIN)
    expect(setCookie).toBe(
      `${RETURN_TO_COOKIE}=${encodeURIComponent(page)}; Max-Age=600; Path=/; HttpOnly; SameSite=Lax`,
    )
  })

  test('is Secure when the admin is served over https', () => {
    expect(returnToCookie('https://admin.example/users', 'https://admin.example')).toEndWith('; Secure')
    expect(clearReturnToCookie('https://admin.example')).toEndWith('; Secure')
  })

  test('is dropped with Max-Age=0', () => {
    expect(clearReturnToCookie(ADMIN)).toBe(`${RETURN_TO_COOKIE}=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax`)
  })

  test('reads back the page it kept, among other cookies', () => {
    const header = `better-auth.session_token=abc; ${cookieOf(returnToCookie(page, ADMIN))}; other=1`
    expect(readReturnTo(header, ADMIN)).toBe(page)
  })

  test('answers null without the cookie, for the home, or for a value it cannot decode', () => {
    expect(readReturnTo(undefined, ADMIN)).toBeNull()
    expect(readReturnTo('other=1', ADMIN)).toBeNull()
    expect(readReturnTo(cookieOf(returnToCookie(`${ADMIN}/`, ADMIN)), ADMIN)).toBeNull()
    expect(readReturnTo(`${RETURN_TO_COOKIE}=%E0%A4%A`, ADMIN)).toBeNull()
  })

  test('a cookie the visitor wrote to another host falls back to the home', () => {
    for (const value of ['https://evil.example/', '//evil.example', '/\\evil.example', '/%2e%2e%2f%2fevil'])
      expect({ value, read: readReturnTo(`${RETURN_TO_COOKIE}=${encodeURIComponent(value)}`, ADMIN) }).toEqual({
        value,
        read: null,
      })
  })
})
