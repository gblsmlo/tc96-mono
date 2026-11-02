import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { GlobalRegistrator } from '@happy-dom/global-registrator'
import { proxyAuthRequest, signOut } from '../src/features/auth'

// These run on the server, where `Headers` keeps `cookie` and `set-cookie`. happy-dom's `Headers` drops both, as a
// browser's does, so the DOM globals the preload registered are lifted for this file and put back after it.
beforeAll(() => GlobalRegistrator.unregister())
afterAll(() => GlobalRegistrator.register())

type Call = { url: string; init: RequestInit }

function recordingFetch(answer: () => Response) {
  const calls: Call[] = []
  const doFetch = (async (url: URL | string, init: RequestInit = {}) => {
    calls.push({ url: String(url), init })
    return answer()
  }) as unknown as typeof fetch
  return { calls, doFetch }
}

describe('signOut (C118)', () => {
  test('ends the session at the api and targets WEB_URL/login', async () => {
    const { calls, doFetch } = recordingFetch(
      () => new Response('{}', { headers: { 'set-cookie': 'session=; Max-Age=0; Path=/' } }),
    )
    const result = await signOut({
      apiUrl: 'http://api.test',
      webUrl: 'http://web.test',
      cookie: 'session=abc',
      origin: 'http://admin.test',
      fetch: doFetch,
    })
    expect(calls).toHaveLength(1)
    expect(calls[0]?.url).toBe('http://api.test/api/auth/sign-out')
    expect(calls[0]?.init.method).toBe('POST')
    const headers = calls[0]?.init.headers as Headers
    expect(headers.get('cookie')).toBe('session=abc')
    expect(headers.get('origin')).toBe('http://admin.test')
    expect(result.redirectTo).toBe('http://web.test/login')
    expect(result.setCookies).toEqual(['session=; Max-Age=0; Path=/'])
  })

  test('a failed sign-out throws instead of claiming the user left', async () => {
    const { doFetch } = recordingFetch(() => new Response('{}', { status: 500 }))
    const error = await signOut({ apiUrl: 'http://api.test', webUrl: 'http://web.test', fetch: doFetch }).catch(
      (caught: unknown) => caught,
    )
    expect(error).toBeInstanceOf(Error)
  })
})

describe('proxyAuthRequest (I29)', () => {
  test('forwards method, path, query, body and cookie to API_URL and relays Set-Cookie', async () => {
    const upstream = new Response('{"ok":true}', { status: 200, headers: { 'content-type': 'application/json' } })
    upstream.headers.append('set-cookie', 'a=1; Path=/; HttpOnly')
    upstream.headers.append('set-cookie', 'b=2; Path=/')
    const { calls, doFetch } = recordingFetch(() => upstream)

    const response = await proxyAuthRequest(
      new Request('http://admin.test/api/auth/sign-in/email?next=1', {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: 'session=abc', origin: 'http://admin.test' },
        body: '{"email":"a@b.c"}',
      }),
      { apiUrl: 'http://api.test', fetch: doFetch },
    )

    expect(calls).toHaveLength(1)
    expect(calls[0]?.url).toBe('http://api.test/api/auth/sign-in/email?next=1')
    expect(calls[0]?.init.method).toBe('POST')
    expect(new TextDecoder().decode(calls[0]?.init.body as ArrayBuffer)).toBe('{"email":"a@b.c"}')
    const headers = calls[0]?.init.headers as Headers
    expect(headers.get('cookie')).toBe('session=abc')
    expect(headers.get('content-type')).toBe('application/json')
    expect(response.status).toBe(200)
    expect(await response.text()).toBe('{"ok":true}')
    expect(response.headers.getSetCookie()).toEqual(['a=1; Path=/; HttpOnly', 'b=2; Path=/'])
  })

  test('a GET carries no body and an api redirect is handed back, not followed', async () => {
    const { calls, doFetch } = recordingFetch(() => new Response(null, { status: 302, headers: { location: '/x' } }))
    const response = await proxyAuthRequest(new Request('http://admin.test/api/auth/get-session'), {
      apiUrl: 'http://api.test',
      fetch: doFetch,
    })
    expect(calls[0]?.init.body).toBeUndefined()
    expect(calls[0]?.init.redirect).toBe('manual')
    expect(response.status).toBe(302)
    expect(response.headers.get('location')).toBe('/x')
  })
})
