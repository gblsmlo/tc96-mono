import { afterEach, describe, expect, spyOn, test } from 'bun:test'
import { clearReturnToCookie, returnToCookie } from '../src/features/auth/lib/return-to.server'
import { sessionOfRequest, signOutOfRequest, takeReturnTo } from '../src/features/auth/functions/auth.server'
import { serverEnv } from '../src/server/env'
import { respondIn } from './start-request'

// The request-scoped side of the auth server functions: what each answers and the headers it sets on the response,
// run inside a Start request with the api answered by a spy on fetch. The env comes from .env.test.

const { ADMIN_URL, RETURN_TO_COOKIE_NAME } = serverEnv()
const page = `${ADMIN_URL}/tasks?limit=20&offset=0`
const signInUrl = 'http://web.test:3000/sign-in'
const ada = { id: 1, name: 'Ada Lovelace', email: 'ada@example.com' }

const request = (cookie?: string) =>
  new Request(`${ADMIN_URL}/_serverFn`, { method: 'POST', headers: cookie ? { cookie } : {} })
const cookieOf = (setCookie: string) => setCookie.split(';')[0] ?? ''
// Bun's `typeof fetch` also carries `preconnect`, which a test double does not need.
const answering = (response: () => Response) =>
  spyOn(globalThis, 'fetch').mockImplementation((async () => response()) as unknown as typeof fetch)

afterEach(() => {
  ;(globalThis.fetch as unknown as { mockRestore?: () => void }).mockRestore?.()
})

describe('takeReturnTo', () => {
  test('answers the page the cookie kept, drops the cookie and is never cached', async () => {
    const kept = cookieOf(returnToCookie(RETURN_TO_COOKIE_NAME, page, ADMIN_URL))
    const { value, headers } = await respondIn(request(kept), async () => takeReturnTo())

    expect(value).toBe(page)
    expect(headers.getSetCookie()).toEqual([clearReturnToCookie(RETURN_TO_COOKIE_NAME, ADMIN_URL)])
    expect(headers.get('cache-control')).toBe('no-store')
  })

  test('a kept page on another host answers null, so the home opens, and the cookie is still dropped', async () => {
    const forged = `${RETURN_TO_COOKIE_NAME}=${encodeURIComponent('https://evil.example/tasks')}`
    const { value, headers } = await respondIn(request(forged), async () => takeReturnTo())

    expect(value).toBeNull()
    expect(headers.getSetCookie()).toEqual([clearReturnToCookie(RETURN_TO_COOKIE_NAME, ADMIN_URL)])
  })

  test('without the cookie, answers null and still drops it', async () => {
    const { value, headers } = await respondIn(request(), async () => takeReturnTo())

    expect(value).toBeNull()
    expect(headers.getSetCookie()).toEqual([clearReturnToCookie(RETURN_TO_COOKIE_NAME, ADMIN_URL)])
  })
})

describe('sessionOfRequest', () => {
  test.each([
    ['without a session', () => Response.json({ title: 'Unauthorized', status: 401 }, { status: 401 })],
    ['with a session', () => Response.json(ada)],
  ])("is no-store %s, so no cache serves one visitor's session to another", async (_name, answer) => {
    answering(answer)
    const { headers } = await respondIn(request('better-auth.session_token=abc'), () => sessionOfRequest('/tasks'))

    expect(headers.get('cache-control')).toBe('no-store')
  })

  test('without a session, keeps the page asked for in the return-to cookie, never in the answer', async () => {
    answering(() => Response.json({ title: 'Unauthorized', status: 401 }, { status: 401 }))
    const { value, headers } = await respondIn(request(), () => sessionOfRequest('/tasks?limit=20&offset=0'))

    expect(value).toEqual({ user: null, signInUrl })
    expect(headers.getSetCookie()).toEqual([returnToCookie(RETURN_TO_COOKIE_NAME, page, ADMIN_URL)])
    expect(headers.get('cache-control')).toBe('no-store')
  })

  test('with a session, answers the user and sets no cookie', async () => {
    answering(() => Response.json(ada))
    const { value, headers } = await respondIn(request('better-auth.session_token=abc'), () =>
      sessionOfRequest('/tasks'),
    )

    expect(value).toEqual({ user: ada, signInUrl } as never)
    expect(headers.getSetCookie()).toEqual([])
    expect(headers.get('cache-control')).toBe('no-store')
  })
})

describe("sessionOfRequest: the api's session cookie", () => {
  const renewed = 'better-auth.session_token=abc.sig; Max-Age=2592000; Path=/; HttpOnly; SameSite=Lax'
  const cleared = 'better-auth.session_token=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax'
  const answeringWith = (status: number, body: unknown, setCookie: string) =>
    answering(() => {
      const headers = new Headers({ 'content-type': 'application/json' })
      headers.append('set-cookie', setCookie)
      return new Response(JSON.stringify(body), { status, headers })
    })

  test('with a session the api renewed, passes the renewed cookie on to the browser', async () => {
    answeringWith(200, ada, renewed)
    const { value, headers } = await respondIn(request('better-auth.session_token=abc'), () =>
      sessionOfRequest('/tasks'),
    )

    expect(value).toEqual({ user: ada, signInUrl } as never)
    expect(headers.getSetCookie()).toEqual([renewed])
  })

  test('with a session the api found expired, passes the cleared cookie on next to the return-to cookie', async () => {
    answeringWith(401, { title: 'Unauthorized', status: 401 }, cleared)
    const { headers } = await respondIn(request('better-auth.session_token=abc'), () =>
      sessionOfRequest('/tasks?limit=20&offset=0'),
    )

    expect(headers.getSetCookie()).toEqual([cleared, returnToCookie(RETURN_TO_COOKIE_NAME, page, ADMIN_URL)])
  })
})

describe('the guard and the home in one request', () => {
  test('the renewed session cookie survives the home dropping the return-to cookie', async () => {
    const renewed = 'better-auth.session_token=abc.sig; Max-Age=2592000; Path=/; HttpOnly; SameSite=Lax'
    answering(() => {
      const response = Response.json(ada)
      response.headers.append('set-cookie', renewed)
      return response
    })
    const { headers } = await respondIn(request('better-auth.session_token=abc'), async () => {
      await sessionOfRequest('/')
      return takeReturnTo()
    })

    expect(headers.getSetCookie()).toEqual([renewed, clearReturnToCookie(RETURN_TO_COOKIE_NAME, ADMIN_URL)])
  })
})

describe('signOutOfRequest', () => {
  test("relays every Set-Cookie of the api's sign-out to the browser, uncached", async () => {
    answering(() => {
      const headers = new Headers()
      headers.append('set-cookie', 'better-auth.session_token=; Max-Age=0; Path=/')
      headers.append('set-cookie', 'better-auth.session_data=; Max-Age=0; Path=/')
      return new Response(null, { status: 200, headers })
    })
    const { headers } = await respondIn(request('better-auth.session_token=abc'), () => signOutOfRequest())

    expect(headers.getSetCookie()).toEqual([
      'better-auth.session_token=; Max-Age=0; Path=/',
      'better-auth.session_data=; Max-Age=0; Path=/',
    ])
    expect(headers.get('cache-control')).toBe('no-store')
  })
})
