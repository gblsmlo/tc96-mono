import { afterEach, describe, expect, spyOn, test } from 'bun:test'
import { proxyToApi } from '../src/features/auth'

// The admin's /api/auth/* route handler, with the network replaced by a spy on fetch. API_URL comes from .env.test.

const fetchSpy = () => spyOn(globalThis, 'fetch')
afterEach(() => {
  ;(globalThis.fetch as unknown as { mockRestore?: () => void }).mockRestore?.()
})

describe('proxyToApi', () => {
  test('forwards method, path, query, body and cookie to the api, and answers its Set-Cookie on the admin', async () => {
    const fetch = fetchSpy().mockResolvedValue(
      new Response('{"success":true}', {
        headers: { 'set-cookie': 'better-auth.session_token=; Max-Age=0; Path=/; HttpOnly' },
      }),
    )
    const body = JSON.stringify({ scope: 'all' })

    const response = await proxyToApi({
      request: new Request('http://admin.test:4000/api/auth/sign-out?from=admin', {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: 'better-auth.session_token=abc' },
        body,
      }),
    })

    expect(fetch).toHaveBeenCalledTimes(1)
    const [input, init] = fetch.mock.calls[0] ?? []
    expect(String(input)).toBe('http://api.test:3001/api/auth/sign-out?from=admin')
    expect(init?.method).toBe('POST')
    expect(new TextDecoder().decode(init?.body as ArrayBuffer)).toBe(body)
    expect(new Headers(init?.headers).get('cookie')).toBe('better-auth.session_token=abc')

    expect(response.status).toBe(200)
    expect(response.headers.get('set-cookie')).toBe('better-auth.session_token=; Max-Age=0; Path=/; HttpOnly')
    expect(await response.text()).toBe('{"success":true}')
  })

  test('reads the session with a GET and no body', async () => {
    const fetch = fetchSpy().mockResolvedValue(Response.json(null))

    await proxyToApi({ request: new Request('http://admin.test:4000/api/auth/get-session') })

    const [input, init] = fetch.mock.calls[0] ?? []
    expect(String(input)).toBe('http://api.test:3001/api/auth/get-session')
    expect(init?.method).toBe('GET')
    expect(init?.body).toBeUndefined()
  })
})
