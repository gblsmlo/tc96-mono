import { afterEach, describe, expect, spyOn, test } from 'bun:test'
import { platformRoleSchema } from '@tc96/auth-schemas/access'
import { banUser, listPlatformUsers, unbanUser } from '../src/features/platform/functions/platform.server'
import { inRequest } from './start-request'

// The calls the platform server functions make to the api's Better Auth `admin` routes, with a spy in place of the
// network. API_URL comes from .env.test.

afterEach(() => {
  ;(globalThis.fetch as unknown as { mockRestore?: () => void }).mockRestore?.()
})

const ADMIN_ORIGIN = 'http://admin.test:4000'
const fromAdminPage = () =>
  new Request(`${ADMIN_ORIGIN}/_serverFn/x`, {
    method: 'POST',
    headers: { cookie: 'better-auth.session_token=abc', origin: ADMIN_ORIGIN },
  })

type Call = { method: string; url: URL; body: unknown }

const api = (routes: Record<string, () => Response>) => {
  const calls: Call[] = []
  spyOn(globalThis, 'fetch').mockImplementation((async (input: string | URL, init?: RequestInit) => {
    const url = new URL(String(input))
    calls.push({ method: init?.method ?? 'GET', url, body: init?.body ? JSON.parse(String(init.body)) : undefined })
    const route = routes[url.pathname]
    return route ? route() : new Response('not found', { status: 404 })
  }) as unknown as typeof fetch)
  return calls
}

const restore = () => (globalThis.fetch as unknown as { mockRestore: () => void }).mockRestore()

describe('listPlatformUsers', () => {
  test('every user oldest first, with the platform role (user when unset) and the ban, and who is looking', async () => {
    const calls = api({
      '/api/auth/admin/list-users': () =>
        Response.json({
          users: [
            { id: 1, name: 'Ana', email: 'ana@example.com', role: platformRoleSchema.enum.admin, banned: false },
            { id: 2, name: 'Bob', email: 'bob@example.com', role: null, banned: true },
          ],
          total: 2,
        }),
      '/api/auth/get-session': () => Response.json({ user: { id: '1' }, session: {} }),
    })

    expect(await inRequest(fromAdminPage(), () => listPlatformUsers())).toEqual({
      users: [
        { id: '1', name: 'Ana', email: 'ana@example.com', role: platformRoleSchema.enum.admin, banned: false },
        { id: '2', name: 'Bob', email: 'bob@example.com', role: platformRoleSchema.enum.user, banned: true },
      ],
      selfId: '1',
    })
    const list = calls.find(({ url }) => url.pathname === '/api/auth/admin/list-users')
    expect(Object.fromEntries(list?.url.searchParams ?? [])).toEqual({
      limit: '100',
      sortBy: 'createdAt',
      sortDirection: 'asc',
    })
  })

  test('a 403 or a 401 is the refused state, never an error; any other failure throws', async () => {
    for (const status of [401, 403]) {
      api({
        '/api/auth/admin/list-users': () => Response.json({ code: 'FORBIDDEN' }, { status }),
        '/api/auth/get-session': () => Response.json(null),
      })
      expect(await inRequest(fromAdminPage(), () => listPlatformUsers())).toEqual({ refused: true })
      restore()
    }
    api({
      '/api/auth/admin/list-users': () => new Response('boom', { status: 500 }),
      '/api/auth/get-session': () => Response.json(null),
    })
    await expect(inRequest(fromAdminPage(), () => listPlatformUsers())).rejects.toThrow('list-users answered 500')
  })
})

describe('banUser and unbanUser', () => {
  test('send the user id to the ban and unban routes, and a 403 is a refusal by the role', async () => {
    const calls = api({
      '/api/auth/admin/ban-user': () => Response.json({ user: {} }),
      '/api/auth/admin/unban-user': () => Response.json({ code: 'FORBIDDEN' }, { status: 403 }),
    })
    expect(await inRequest(fromAdminPage(), () => banUser('2'))).toEqual({ ok: true })
    expect(await inRequest(fromAdminPage(), () => unbanUser('2'))).toEqual({
      ok: false,
      forbidden: true,
      code: 'FORBIDDEN',
    })
    expect(calls.map(({ url, body }) => [url.pathname, body])).toEqual([
      ['/api/auth/admin/ban-user', { userId: '2' }],
      ['/api/auth/admin/unban-user', { userId: '2' }],
    ])
  })
})
