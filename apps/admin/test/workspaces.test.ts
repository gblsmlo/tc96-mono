import { afterEach, describe, expect, spyOn, test } from 'bun:test'
import { roleSchema } from '@tc96/auth-schemas/access'
import {
  addWorkspaceMember,
  createWorkspace,
  deleteWorkspace,
  listWorkspaces,
  removeWorkspaceMember,
  renameWorkspace,
} from '../src/features/workspaces/functions/workspaces.server'
import { inRequest } from './start-request'

// The calls the workspaces server functions make to the api's Better Auth routes, with a spy in place of the network.
// API_URL comes from .env.test.

afterEach(() => {
  ;(globalThis.fetch as unknown as { mockRestore?: () => void }).mockRestore?.()
})

const { admin, member } = roleSchema.enum
const ADMIN_ORIGIN = 'http://admin.test:4000'
const COOKIE = 'better-auth.session_token=abc'

const fromAdminPage = () =>
  new Request(`${ADMIN_ORIGIN}/_serverFn/x`, { method: 'POST', headers: { cookie: COOKIE, origin: ADMIN_ORIGIN } })

type Call = { method: string; url: URL; body: unknown }

const api = (routes: Record<string, (url: URL) => Response>) => {
  const calls: Call[] = []
  spyOn(globalThis, 'fetch').mockImplementation((async (input: string | URL, init?: RequestInit) => {
    const url = new URL(String(input))
    calls.push({ method: init?.method ?? 'GET', url, body: init?.body ? JSON.parse(String(init.body)) : undefined })
    const route = routes[url.pathname]
    return route ? route(url) : new Response('not found', { status: 404 })
  }) as unknown as typeof fetch)
  return calls
}

const refused = (status: number, code?: string) => () => Response.json({ code, message: 'refused' }, { status })

const activeMember = (role: string) => () => Response.json({ userId: 1, organizationId: 7, role })

describe('listWorkspaces', () => {
  test('the workspaces oldest first, their members when the person is in one, the people and who is looking', async () => {
    api({
      '/api/auth/organization/list-teams': () =>
        Response.json([
          { id: 9, name: 'Novo', createdAt: '2026-12-16T12:00:00Z' },
          { id: 8, name: 'Acme', createdAt: '2026-12-15T12:00:00Z' },
        ]),
      '/api/auth/organization/get-active-member': activeMember(admin),
      '/api/auth/organization/list-members': () =>
        Response.json({
          members: [
            { userId: 1, user: { name: 'Ana', email: 'ana@example.com' } },
            { userId: 2, user: { name: 'Bia', email: 'bia@example.com' } },
          ],
        }),
      '/api/auth/organization/list-team-members': (url) =>
        url.searchParams.get('teamId') === '8'
          ? Response.json([{ userId: 1 }, { userId: 2 }])
          : refused(400, 'USER_IS_NOT_A_MEMBER_OF_THE_TEAM')(),
    })

    const view = await inRequest(fromAdminPage(), () => listWorkspaces())

    expect(view).toEqual({
      workspaces: [
        {
          id: '8',
          name: 'Acme',
          members: [
            { userId: '1', name: 'Ana', email: 'ana@example.com' },
            { userId: '2', name: 'Bia', email: 'bia@example.com' },
          ],
        },
        { id: '9', name: 'Novo', members: null },
      ],
      people: [
        { userId: '1', name: 'Ana', email: 'ana@example.com' },
        { userId: '2', name: 'Bia', email: 'bia@example.com' },
      ],
      self: { userId: '1', role: admin },
    })
  })

  test('no active organization and not a member are the no-permission states; a failure throws', async () => {
    const others = {
      '/api/auth/organization/get-active-member': activeMember(member),
      '/api/auth/organization/list-members': () => Response.json({ members: [] }),
    }
    api({ ...others, '/api/auth/organization/list-teams': refused(400, 'NO_ACTIVE_ORGANIZATION') })
    expect(await inRequest(fromAdminPage(), () => listWorkspaces())).toEqual({
      forbidden: true,
      reason: 'no-organization',
    })
    ;(globalThis.fetch as unknown as { mockRestore: () => void }).mockRestore()
    api({ ...others, '/api/auth/organization/list-teams': refused(403) })
    expect(await inRequest(fromAdminPage(), () => listWorkspaces())).toEqual({
      forbidden: true,
      reason: 'missing-permission',
    })
    ;(globalThis.fetch as unknown as { mockRestore: () => void }).mockRestore()
    api({ ...others, '/api/auth/organization/list-teams': refused(500) })
    await expect(inRequest(fromAdminPage(), () => listWorkspaces())).rejects.toThrow('list-teams answered 500')
  })
})

describe('the workspace writes', () => {
  test('each write names the active organization as a string, with the ids the screen sent', async () => {
    const calls = api({
      '/api/auth/organization/get-active-member': activeMember(admin),
      '/api/auth/organization/create-team': () => Response.json({ id: 9 }),
      '/api/auth/organization/update-team': () => Response.json({ id: 9 }),
      '/api/auth/organization/remove-team': () => Response.json({ message: 'ok' }),
      '/api/auth/organization/add-team-member': () => Response.json({ id: 1 }),
      '/api/auth/organization/remove-team-member': () => Response.json({ message: 'ok' }),
    })

    const results = await inRequest(fromAdminPage(), async () => [
      await createWorkspace('Vendas'),
      await renameWorkspace({ teamId: '9', name: 'Comercial' }),
      await addWorkspaceMember({ teamId: '9', userId: '2' }),
      await removeWorkspaceMember({ teamId: '9', userId: '2' }),
      await deleteWorkspace('9'),
    ])

    expect(results).toEqual(Array(5).fill({ ok: true }))
    expect(calls.filter(({ method }) => method === 'POST').map(({ url, body }) => [url.pathname, body])).toEqual([
      ['/api/auth/organization/create-team', { name: 'Vendas', organizationId: '7' }],
      ['/api/auth/organization/update-team', { teamId: '9', data: { name: 'Comercial', organizationId: '7' } }],
      ['/api/auth/organization/add-team-member', { teamId: '9', userId: '2', organizationId: '7' }],
      ['/api/auth/organization/remove-team-member', { teamId: '9', userId: '2', organizationId: '7' }],
      ['/api/auth/organization/remove-team', { teamId: '9', organizationId: '7' }],
    ])
  })

  test('a 403 is a refusal by the role, a 400 a refusal Better Auth names, and without an active membership nothing is written', async () => {
    api({
      '/api/auth/organization/get-active-member': activeMember(member),
      '/api/auth/organization/create-team': refused(403, 'YOU_ARE_NOT_ALLOWED_TO_CREATE_TEAMS_IN_THIS_ORGANIZATION'),
      '/api/auth/organization/remove-team': refused(400, 'UNABLE_TO_REMOVE_LAST_TEAM'),
    })
    expect(await inRequest(fromAdminPage(), () => createWorkspace('Vendas'))).toEqual({
      ok: false,
      forbidden: true,
      code: 'YOU_ARE_NOT_ALLOWED_TO_CREATE_TEAMS_IN_THIS_ORGANIZATION',
    })
    expect(await inRequest(fromAdminPage(), () => deleteWorkspace('9'))).toEqual({
      ok: false,
      forbidden: false,
      code: 'UNABLE_TO_REMOVE_LAST_TEAM',
    })
    ;(globalThis.fetch as unknown as { mockRestore: () => void }).mockRestore()
    const calls = api({ '/api/auth/organization/get-active-member': refused(400, 'NO_ACTIVE_ORGANIZATION') })
    expect(await inRequest(fromAdminPage(), () => createWorkspace('Vendas'))).toMatchObject({ ok: false })
    expect(calls.filter(({ method }) => method === 'POST')).toEqual([])
  })
})
