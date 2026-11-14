import { describe, expect, mock, test } from 'bun:test'
import type { AuthFetch } from '../src/auth-client'
import { proxyAuthRequest } from '../src/proxy-auth-request'

const API = 'http://api.internal:3001'

/** A fetch double that records what it was asked and answers `response`. */
const fakeFetch = (response: () => Response) => {
  const calls: { url: string; init: RequestInit | undefined }[] = []
  const fetch = mock<AuthFetch>(async (input, init) => {
    calls.push({ url: String(input), init })
    return response()
  })
  return { fetch, calls }
}

describe('proxyAuthRequest', () => {
  test('forwards method, path, query and body to the api, without hop-by-hop headers and without following redirects', async () => {
    const { fetch, calls } = fakeFetch(() => Response.json({ ok: true }))
    const body = JSON.stringify({ email: 'ana@example.com', password: 'secret' })
    const request = new Request('http://admin.local:4000/api/auth/sign-in/email?x=1', {
      method: 'POST',
      headers: {
        host: 'admin.local:4000',
        connection: 'keep-alive',
        'content-length': String(body.length),
        'content-type': 'application/json',
        cookie: 'better-auth.session_token=abc',
      },
      body,
    })

    await proxyAuthRequest(request, API, { fetch })

    expect(calls).toHaveLength(1)
    const [call] = calls
    expect(call?.url).toBe('http://api.internal:3001/api/auth/sign-in/email?x=1')
    expect(call?.init?.method).toBe('POST')
    expect(call?.init?.redirect).toBe('manual')
    expect(new TextDecoder().decode(call?.init?.body as ArrayBuffer)).toBe(body)
    const headers = new Headers(call?.init?.headers)
    expect(headers.has('host')).toBe(false)
    expect(headers.has('connection')).toBe(false)
    expect(headers.has('content-length')).toBe(false)
    expect(headers.get('content-type')).toBe('application/json')
    expect(headers.get('cookie')).toBe('better-auth.session_token=abc')
  })

  test('sends no body for GET', async () => {
    const { fetch, calls } = fakeFetch(() => Response.json({ session: null }))

    await proxyAuthRequest(new Request('http://admin.local:4000/api/auth/get-session'), API, { fetch })

    expect(calls[0]?.init?.method).toBe('GET')
    expect(calls[0]?.init?.body).toBeUndefined()
  })

  test('answers with the api status, body and headers, without content-encoding and content-length', async () => {
    const { fetch } = fakeFetch(
      () =>
        new Response('{"redirect":true}', {
          status: 302,
          headers: {
            location: 'http://localhost:3000/',
            'set-cookie': 'better-auth.session_token=abc; Path=/; HttpOnly',
            'content-encoding': 'gzip',
            'content-length': '17',
          },
        }),
    )

    const response = await proxyAuthRequest(new Request('http://admin.local:4000/api/auth/callback'), API, { fetch })

    expect(response.status).toBe(302)
    expect(response.headers.get('location')).toBe('http://localhost:3000/')
    expect(response.headers.get('set-cookie')).toBe('better-auth.session_token=abc; Path=/; HttpOnly')
    expect(response.headers.has('content-encoding')).toBe(false)
    expect(response.headers.has('content-length')).toBe(false)
    expect(await response.text()).toBe('{"redirect":true}')
  })

  test('lets a network failure of the api reach the caller', async () => {
    const fetch = mock<AuthFetch>(async () => {
      throw new TypeError('Unable to connect. Is the computer able to access the url?')
    })

    await expect(
      proxyAuthRequest(new Request('http://admin.local:4000/api/auth/get-session'), API, { fetch }),
    ).rejects.toThrow('Unable to connect')
  })

  test('drops every hop-by-hop header of RFC 9110 from the request', async () => {
    const { fetch, calls } = fakeFetch(() => Response.json({ ok: true }))
    const request = new Request('http://admin.local:4000/api/auth/get-session', {
      headers: {
        connection: 'keep-alive, upgrade',
        'keep-alive': 'timeout=5',
        'proxy-authenticate': 'Basic',
        'proxy-authorization': 'Basic Zm9vOmJhcg==',
        te: 'trailers',
        trailer: 'expires',
        'transfer-encoding': 'chunked',
        upgrade: 'websocket',
        accept: 'application/json',
      },
    })

    await proxyAuthRequest(request, API, { fetch })

    const headers = new Headers(calls[0]?.init?.headers)
    const hopByHop = [
      'connection',
      'keep-alive',
      'proxy-authenticate',
      'proxy-authorization',
      'te',
      'trailer',
      'transfer-encoding',
      'upgrade',
    ]
    expect(hopByHop.filter((name) => headers.has(name))).toEqual([])
    expect(headers.get('accept')).toBe('application/json')
  })

  test('answers without transfer-encoding, keep-alive and connection, and keeps every set-cookie', async () => {
    const { fetch } = fakeFetch(() => {
      const headers = new Headers({
        'transfer-encoding': 'chunked',
        'keep-alive': 'timeout=5',
        connection: 'keep-alive',
        'content-type': 'application/json',
      })
      headers.append('set-cookie', 'better-auth.session_token=abc; Path=/; HttpOnly')
      headers.append('set-cookie', 'better-auth.session_data=xyz; Path=/; HttpOnly')
      return new Response('{}', { headers })
    })

    const response = await proxyAuthRequest(new Request('http://admin.local:4000/api/auth/get-session'), API, { fetch })

    expect(['transfer-encoding', 'keep-alive', 'connection'].filter((name) => response.headers.has(name))).toEqual([])
    expect(response.headers.get('content-type')).toBe('application/json')
    expect(response.headers.getSetCookie()).toEqual([
      'better-auth.session_token=abc; Path=/; HttpOnly',
      'better-auth.session_data=xyz; Path=/; HttpOnly',
    ])
  })

  test('refuses a path that starts with // instead of forwarding the cookie to another host', async () => {
    const { fetch } = fakeFetch(() => Response.json({ ok: true }))
    const request = new Request('http://admin.local:4000//evil.example/api/auth/get-session', {
      headers: { cookie: 'better-auth.session_token=abc' },
    })

    await expect(proxyAuthRequest(request, API, { fetch })).rejects.toThrow(
      'proxyAuthRequest: refused the path //evil.example/api/auth/get-session',
    )
    expect(fetch).not.toHaveBeenCalled()
  })

  test('keeps the api origin for a normal path', async () => {
    const { fetch, calls } = fakeFetch(() => Response.json({ ok: true }))

    await proxyAuthRequest(new Request('http://admin.local:4000/api/auth/sign-out', { method: 'POST' }), API, { fetch })

    expect(new URL(calls[0]?.url ?? '').origin).toBe(API)
  })

  test('refuses an apiUrl with a path, so a base path is never dropped', async () => {
    const { fetch } = fakeFetch(() => Response.json({ ok: true }))

    await expect(
      proxyAuthRequest(new Request('http://admin.local:4000/api/auth/get-session'), `${API}/v1`, { fetch }),
    ).rejects.toThrow('proxyAuthRequest: apiUrl must be an origin (scheme and host, no path)')
    expect(fetch).not.toHaveBeenCalled()
  })
})
