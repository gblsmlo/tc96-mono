import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { proxyAuthRequest, signOut } from '../src/features/auth'
import { withServerFetchApi } from './dom'

// These run on the server, where `Headers` keeps `cookie` and `set-cookie`. happy-dom's `Headers` drops both, as a
// browser's does, so this file swaps the server's fetch API in and puts the DOM's back, leaving the registrator alone.
const serverApi = withServerFetchApi()
beforeAll(serverApi.use)
afterAll(serverApi.restore)

const PEER = '198.51.100.7'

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
      { apiUrl: 'http://api.test', fetch: doFetch, clientAddress: PEER },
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
      clientAddress: PEER,
    })
    expect(calls[0]?.init.body).toBeUndefined()
    expect(calls[0]?.init.redirect).toBe('manual')
    expect(response.status).toBe(302)
    expect(response.headers.get('location')).toBe('/x')
  })
})

const relay = (path: string, init: RequestInit = {}, options: { proxySecret?: string } = {}) => {
  const recorded = recordingFetch(() => new Response('{}', { headers: { 'content-type': 'application/json' } }))
  const request = new Request(`http://admin.test${path}`, init)
  const done = proxyAuthRequest(request, {
    apiUrl: 'http://api.test',
    fetch: recorded.doFetch,
    clientAddress: PEER,
    ...options,
  })
  return { ...recorded, done }
}

describe('the forwarded client address (I76)', () => {
  test("is the connecting peer: exactly one x-tc96-client-ip, and none of the browser's forwarding headers", async () => {
    const { calls, done } = relay('/api/auth/sign-in/email', {
      method: 'POST',
      body: '{}',
      headers: { 'x-forwarded-for': '203.0.113.9', 'x-real-ip': '203.0.113.9', 'x-tc96-client-ip': '203.0.113.9' },
    })
    await done
    const headers = calls[0]?.init.headers as Headers
    expect(headers.get('x-tc96-client-ip')).toBe(PEER)
    expect(headers.get('x-forwarded-for')).toBeNull()
    expect(headers.get('x-real-ip')).toBeNull()
    expect([...headers.keys()].filter((name) => name === 'x-tc96-client-ip')).toHaveLength(1)
  })

  test('sends the proxy secret only when one is set', async () => {
    const withSecret = relay('/api/auth/get-session', {}, { proxySecret: 's'.repeat(32) })
    await withSecret.done
    expect((withSecret.calls[0]?.init.headers as Headers | undefined)?.get('x-tc96-proxy-secret')).toBe('s'.repeat(32))

    for (const proxySecret of [undefined, '']) {
      const without = relay('/api/auth/get-session', { headers: { 'x-tc96-proxy-secret': 'forged' } }, { proxySecret })
      await without.done
      expect((without.calls[0]?.init.headers as Headers | undefined)?.get('x-tc96-proxy-secret')).toBeNull()
    }
  })
})

describe('the relayed paths (I77)', () => {
  test('/api/auth/sign-in/email is relayed', async () => {
    const { calls, done } = relay('/api/auth/sign-in/email')
    expect((await done).status).toBe(200)
    expect(calls).toHaveLength(1)
  })

  test.each([
    '/API/auth/sign-in/email',
    '/api/authx',
    '/api/auth',
    '/api/workspaces',
    '/api/auth/..%2fworkspaces',
    '/api/auth/..%2Fworkspaces',
    '/api/auth/%5C..',
    '/api/auth/%5c..',
    '/api/auth/%2F',
    '/api/auth/%2f',
  ])('%s answers 404 and never reaches the api', async (path) => {
    const { calls, done } = relay(path)
    expect((await done).status).toBe(404)
    expect(calls).toHaveLength(0)
  })

  test('a dot segment that leaves /api/auth/ is not relayed either', async () => {
    const { calls, done } = relay('/api/auth/../workspaces')
    expect((await done).status).toBe(404)
    expect(calls).toHaveLength(0)
  })
})

describe('the relayed response headers (I78)', () => {
  test('keeps the cookies and the content type and drops CORS and unknown headers', async () => {
    const upstream = new Response('{}', {
      headers: {
        'access-control-allow-origin': 'http://web.test',
        'access-control-allow-credentials': 'true',
        'x-custom': 'secret',
        'content-type': 'application/json',
      },
    })
    upstream.headers.append('set-cookie', 'a=1; Path=/; HttpOnly')
    upstream.headers.append('set-cookie', 'b=2; Path=/')
    const { doFetch } = recordingFetch(() => upstream)
    const response = await proxyAuthRequest(new Request('http://admin.test/api/auth/get-session'), {
      apiUrl: 'http://api.test',
      fetch: doFetch,
      clientAddress: PEER,
    })

    expect(response.headers.getSetCookie()).toEqual(['a=1; Path=/; HttpOnly', 'b=2; Path=/'])
    expect(response.headers.get('content-type')).toBe('application/json')
    expect(response.headers.get('access-control-allow-origin')).toBeNull()
    expect(response.headers.get('access-control-allow-credentials')).toBeNull()
    expect(response.headers.get('x-custom')).toBeNull()
  })
})
