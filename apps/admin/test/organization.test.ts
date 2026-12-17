import { afterEach, describe, expect, spyOn, test } from 'bun:test'
import { isRedirect } from '@tanstack/react-router'
import { roleSchema } from '@tc96/auth-schemas/access'
import {
  cancelInvitation,
  createOrganization,
  inviteMember,
  listInvitations,
  listMembers,
  readOrganizations,
  removeMember,
  setActiveOrganization,
  updateMemberRole,
} from '../src/features/organization/functions/organization.server'
import { organizationSlug } from '../src/features/organization/lib/organization-slug'
import { requireOrganization } from '../src/features/organization/lib/organization-state'
import { pendingInvitations } from '../src/features/organization/lib/pending-invitations'
import { respondIn } from './start-request'

// The organization capability of the admin: the guard's decision (pure), and the calls its server functions make to
// the api's Better Auth routes, with a spy in place of the network. API_URL comes from .env.test.

afterEach(() => {
  ;(globalThis.fetch as unknown as { mockRestore?: () => void }).mockRestore?.()
})

const { owner, admin, member } = roleSchema.enum
const ADMIN_ORIGIN = 'http://admin.test:4000'
const COOKIE = 'better-auth.session_token=abc'

/** A server function call from the admin's own page: the browser sends the session cookie and the admin's Origin. */
const fromAdminPage = () =>
  new Request(`${ADMIN_ORIGIN}/_serverFn/x`, { method: 'POST', headers: { cookie: COOKIE, origin: ADMIN_ORIGIN } })

type Call = { method: string; url: URL; headers: Headers; body: unknown }

/** Answers each call by its path, and records it. */
const api = (routes: Record<string, () => Response>) => {
  const calls: Call[] = []
  spyOn(globalThis, 'fetch').mockImplementation((async (input: string | URL, init?: RequestInit) => {
    const url = new URL(String(input))
    calls.push({
      method: init?.method ?? 'GET',
      url,
      headers: new Headers(init?.headers),
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    })
    const route = routes[url.pathname]
    return route ? route() : new Response('not found', { status: 404 })
  }) as unknown as typeof fetch)
  return calls
}

const refused = (status: number, code?: string) => () => Response.json({ code, message: 'refused' }, { status })

describe('requireOrganization', () => {
  const none = { organizations: [], activeOrganizationId: null }
  const one = { organizations: [{ id: '7', name: 'Acme', slug: 'acme-1' }], activeOrganizationId: '7' }

  test('sends a person with no organization to the onboarding screen, never to a page answering 403', () => {
    for (const path of ['/', '/tasks', '/users']) {
      let thrown: unknown
      try {
        requireOrganization(none, path)
      } catch (error) {
        thrown = error
      }
      expect(isRedirect(thrown)).toBe(true)
      expect((thrown as { options: { to: string } }).options.to).toBe('/onboarding')
    }
  })

  test('lets a person with no organization stay on the onboarding screen', () => {
    expect(requireOrganization(none, '/onboarding')).toEqual(none)
  })

  test('answers the organizations to whoever has one, on any page, the onboarding screen included', () => {
    expect(requireOrganization(one, '/tasks')).toEqual(one)
    expect(requireOrganization(one, '/onboarding')).toEqual(one)
  })
})

describe('organizationSlug', () => {
  test('lowers the name, drops its accents and joins the rest with hyphens, then the suffix', () => {
    expect(organizationSlug('  Ação & Cia. Ltda ', 'ab12')).toBe('acao-cia-ltda-ab12')
  })

  test('cuts a long name, and falls back to the suffix for a name with no letter or digit', () => {
    expect(organizationSlug('a'.repeat(90), 'x1')).toBe(`${'a'.repeat(40)}-x1`)
    expect(organizationSlug('!!!', 'x1')).toBe('x1')
  })
})

describe('pendingInvitations', () => {
  const now = new Date('2026-12-16T12:00:00Z')
  const invitation = (id: string, status: string, expiresAt: string) => ({
    id,
    email: `${id}@example.com`,
    role: member,
    status,
    expiresAt,
  })

  test('keeps the pending ones that have not expired, soonest expiry first', () => {
    const list = [
      invitation('late', 'pending', '2026-12-18T12:00:00Z'),
      invitation('accepted', 'accepted', '2026-12-18T12:00:00Z'),
      invitation('canceled', 'canceled', '2026-12-18T12:00:00Z'),
      invitation('expired', 'pending', '2026-12-16T11:59:59Z'),
      invitation('soon', 'pending', '2026-12-17T12:00:00Z'),
    ]
    expect(pendingInvitations(list, now).map(({ id }) => id)).toEqual(['soon', 'late'])
  })
})

describe('the calls to the api', () => {
  test("readOrganizations: the person's organizations and the active one, as strings, with the cookie and Origin", async () => {
    const renewed = 'better-auth.session_token=abc.sig; Max-Age=2592000; Path=/; HttpOnly'
    const calls = api({
      '/api/auth/organization/list': () => Response.json([{ id: 7, name: 'Acme', slug: 'acme-1', logo: null }]),
      '/api/auth/get-session': () => {
        const response = Response.json({ session: { activeOrganizationId: 7 }, user: { id: '1' } })
        response.headers.append('set-cookie', renewed)
        return response
      },
    })

    const { value, headers } = await respondIn(fromAdminPage(), () => readOrganizations())

    expect(value).toEqual({ organizations: [{ id: '7', name: 'Acme', slug: 'acme-1' }], activeOrganizationId: '7' })
    expect(calls.map(({ url }) => url.href).sort()).toEqual([
      'http://api.test:3001/api/auth/get-session',
      'http://api.test:3001/api/auth/organization/list',
    ])
    for (const call of calls) {
      expect(call.headers.get('cookie')).toBe(COOKIE)
      expect(call.headers.get('origin')).toBe(ADMIN_ORIGIN)
    }
    expect(headers.getSetCookie()).toEqual([renewed])
  })

  test('readOrganizations: no organization and no active one for a person who just signed up', async () => {
    api({
      '/api/auth/organization/list': () => Response.json([]),
      '/api/auth/get-session': () => Response.json({ session: { activeOrganizationId: null }, user: { id: '1' } }),
    })
    const { value } = await respondIn(fromAdminPage(), () => readOrganizations())
    expect(value).toEqual({ organizations: [], activeOrganizationId: null })
  })

  test('readOrganizations: a refusal of the api throws, for the error page, never an empty list', async () => {
    api({ '/api/auth/organization/list': refused(500), '/api/auth/get-session': () => Response.json(null) })
    expect(respondIn(fromAdminPage(), () => readOrganizations())).rejects.toThrow('/organization/list answered 500')
  })

  test('createOrganization: sends the name and a slug made from it, and answers the organization', async () => {
    const calls = api({
      '/api/auth/organization/create': () => Response.json({ id: 8, name: 'Ação Ltda', slug: 'acao-ltda-ab12' }),
    })
    const { value } = await respondIn(fromAdminPage(), () => createOrganization('Ação Ltda', 'ab12'))
    expect(value).toEqual({ id: '8', name: 'Ação Ltda', slug: 'acao-ltda-ab12' })
    expect(calls[0]).toMatchObject({ method: 'POST', body: { name: 'Ação Ltda', slug: 'acao-ltda-ab12' } })
  })

  test('createOrganization: a refusal of Better Auth is a value with its code', async () => {
    api({ '/api/auth/organization/create': refused(400, 'ORGANIZATION_ALREADY_EXISTS') })
    const { value } = await respondIn(fromAdminPage(), () => createOrganization('Acme', 'x'))
    expect(value).toEqual({ refused: true, code: 'ORGANIZATION_ALREADY_EXISTS' })
  })

  test('setActiveOrganization: switches by id, and an organization the person is not in is refused', async () => {
    const calls = api({ '/api/auth/organization/set-active': () => Response.json({ id: 9, name: 'B', slug: 'b' }) })
    expect((await respondIn(fromAdminPage(), () => setActiveOrganization('9'))).value).toEqual({
      id: '9',
      name: 'B',
      slug: 'b',
    })
    expect(calls[0]?.body).toEqual({ organizationId: '9' })
    ;(globalThis.fetch as unknown as { mockRestore: () => void }).mockRestore()

    api({ '/api/auth/organization/set-active': refused(403, 'USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION') })
    expect((await respondIn(fromAdminPage(), () => setActiveOrganization('10'))).value).toBe('refused')
  })

  test('listInvitations: the pending invitations with string ids, and the role of the person', async () => {
    api({
      '/api/auth/organization/list-invitations': () =>
        Response.json([
          { id: 3, email: 'a@example.com', role: member, status: 'pending', expiresAt: '2026-12-18T12:00:00Z' },
          { id: 4, email: 'b@example.com', role: admin, status: 'canceled', expiresAt: '2026-12-18T12:00:00Z' },
        ]),
      '/api/auth/organization/get-active-member': () => Response.json({ role: admin }),
    })
    const { value } = await respondIn(fromAdminPage(), () => listInvitations(new Date('2026-12-16T12:00:00Z')))
    expect(value).toEqual({
      invitations: [
        { id: '3', email: 'a@example.com', role: member, status: 'pending', expiresAt: '2026-12-18T12:00:00Z' },
      ],
      role: admin,
    })
  })

  test('listInvitations: no active organization and not a member are the no-permission states', async () => {
    api({
      '/api/auth/organization/list-invitations': refused(400),
      '/api/auth/organization/get-active-member': refused(400),
    })
    expect((await respondIn(fromAdminPage(), () => listInvitations())).value).toEqual({
      forbidden: true,
      reason: 'no-organization',
    })
    ;(globalThis.fetch as unknown as { mockRestore: () => void }).mockRestore()

    api({
      '/api/auth/organization/list-invitations': refused(403),
      '/api/auth/organization/get-active-member': refused(400),
    })
    expect((await respondIn(fromAdminPage(), () => listInvitations())).value).toEqual({
      forbidden: true,
      reason: 'missing-permission',
    })
  })

  test('inviteMember: sends the email and the role; a 403 is the role refusing, a 400 carries its code', async () => {
    const calls = api({ '/api/auth/organization/invite-member': () => Response.json({ id: 5 }) })
    expect(
      (await respondIn(fromAdminPage(), () => inviteMember({ email: 'x@example.com', role: admin }))).value,
    ).toEqual({ ok: true })
    expect(calls[0]).toMatchObject({ method: 'POST', body: { email: 'x@example.com', role: admin } })
    ;(globalThis.fetch as unknown as { mockRestore: () => void }).mockRestore()

    api({
      '/api/auth/organization/invite-member': refused(403, 'YOU_ARE_NOT_ALLOWED_TO_INVITE_USERS_TO_THIS_ORGANIZATION'),
    })
    expect(
      (await respondIn(fromAdminPage(), () => inviteMember({ email: 'x@example.com', role: member }))).value,
    ).toEqual({ ok: false, forbidden: true, code: 'YOU_ARE_NOT_ALLOWED_TO_INVITE_USERS_TO_THIS_ORGANIZATION' })
    ;(globalThis.fetch as unknown as { mockRestore: () => void }).mockRestore()

    api({ '/api/auth/organization/invite-member': refused(400, 'USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION') })
    expect(
      (await respondIn(fromAdminPage(), () => inviteMember({ email: 'x@example.com', role: member }))).value,
    ).toEqual({ ok: false, forbidden: false, code: 'USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION' })
  })

  test('cancelInvitation: sends the id; a failure of the api throws', async () => {
    const calls = api({ '/api/auth/organization/cancel-invitation': () => Response.json({ id: 3 }) })
    expect((await respondIn(fromAdminPage(), () => cancelInvitation('3'))).value).toEqual({ ok: true })
    expect(calls[0]?.body).toEqual({ invitationId: '3' })
    ;(globalThis.fetch as unknown as { mockRestore: () => void }).mockRestore()

    api({ '/api/auth/organization/cancel-invitation': refused(502) })
    expect(respondIn(fromAdminPage(), () => cancelInvitation('3'))).rejects.toThrow('cancel-invitation answered 502')
  })

  test('listMembers: the members oldest first, with string ids and their role, and who is looking', async () => {
    const person = (name: string) => ({ name, email: `${name.toLowerCase()}@example.com` })
    api({
      '/api/auth/organization/list-members': () =>
        Response.json({
          members: [
            { id: 12, role: member, createdAt: '2026-12-15T00:00:00Z', user: person('Bea') },
            { id: 11, role: owner, createdAt: '2026-12-14T00:00:00Z', user: person('Ana') },
          ],
          total: 2,
        }),
      '/api/auth/organization/get-active-member': () => Response.json({ id: 11, role: owner }),
    })
    expect((await respondIn(fromAdminPage(), () => listMembers())).value).toEqual({
      members: [
        { id: '11', role: owner, name: 'Ana', email: 'ana@example.com' },
        { id: '12', role: member, name: 'Bea', email: 'bea@example.com' },
      ],
      self: { id: '11', role: owner },
    })
  })

  test('listMembers: no active organization and not a member are the no-permission states', async () => {
    for (const [status, reason] of [
      [400, 'no-organization'],
      [403, 'missing-permission'],
    ] as const) {
      api({
        '/api/auth/organization/list-members': refused(status),
        '/api/auth/organization/get-active-member': refused(400),
      })
      expect((await respondIn(fromAdminPage(), () => listMembers())).value).toEqual({ forbidden: true, reason })
      ;(globalThis.fetch as unknown as { mockRestore: () => void }).mockRestore()
    }
  })

  test('updateMemberRole and removeMember: send the membership id and the active organization as a string', async () => {
    const calls = api({
      '/api/auth/organization/get-active-member': () => Response.json({ id: 11, organizationId: 7, role: admin }),
      '/api/auth/organization/update-member-role': () => Response.json({ id: 12 }),
      '/api/auth/organization/remove-member': refused(403, 'YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_MEMBER'),
    })
    expect((await respondIn(fromAdminPage(), () => updateMemberRole({ memberId: '12', role: admin }))).value).toEqual({
      ok: true,
    })
    expect((await respondIn(fromAdminPage(), () => removeMember('12'))).value).toEqual({
      ok: false,
      forbidden: true,
      code: 'YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_MEMBER',
    })
    expect(
      calls.filter(({ method }) => method === 'POST').map(({ url, body }) => ({ path: url.pathname, body })),
    ).toEqual([
      { path: '/api/auth/organization/update-member-role', body: { memberId: '12', role: admin, organizationId: '7' } },
      { path: '/api/auth/organization/remove-member', body: { memberIdOrEmail: '12', organizationId: '7' } },
    ])
  })

  test('updateMemberRole: without an active membership, nothing is written', async () => {
    const calls = api({ '/api/auth/organization/get-active-member': refused(400, 'NO_ACTIVE_ORGANIZATION') })
    expect((await respondIn(fromAdminPage(), () => updateMemberRole({ memberId: '12', role: admin }))).value).toEqual({
      ok: false,
      forbidden: false,
      code: 'NO_ACTIVE_ORGANIZATION',
    })
    expect(calls.map(({ method }) => method)).toEqual(['GET'])
  })
})
