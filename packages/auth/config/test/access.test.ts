import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { ROLE_GRANTS, ROLES, STATEMENTS } from '@tc96/auth-schemas/access'
import * as schema from '@tc96/database/schemas'
import { createTestDb, type TestDb } from '@tc96/database/testing'
import { defaultRoles, defaultStatements } from 'better-auth/plugins/organization/access'
import { accessControl, accessRoles, createAuth, type AuthOptions } from '../src'

// AUTHZ-01: the organization plugin answers from the roles and grants of @tc96/auth-schemas/access, on the test
// database of @tc96/database, built from its real migrations.

const options = {
  schema,
  secret: 'test-secret-at-least-32-characters-long',
  baseURL: 'http://localhost:3000',
} satisfies AuthOptions

// PGlite boots and migrates in memory, and every sign-up or sign-in hashes with scrypt: the setup gets a longer
// timeout than Bun's default 5 s.
const SLOW = 30_000

const account = (name: string) => ({
  name,
  email: `${name.toLowerCase()}@example.com`,
  password: 'correct horse battery',
})
const owner = account('Olivia')
const admin = account('Adam')
const member = account('Mia')
const loner = account('Lou')
const founder = account('Cleo')

let db: TestDb
let auth: ReturnType<typeof createAuth>
let organizationId: string

const signIn = async ({ email, password }: { email: string; password: string }) => {
  const res = await auth.api.signInEmail({ body: { email, password }, asResponse: true })
  const cookie = res.headers.get('set-cookie')
  if (!cookie) throw new Error(`setup: no session cookie for ${email}`)
  return new Headers({ cookie })
}

// The owner creates the organization; the admin and the member are added to it with their role; the loner has none,
// and the founder creates one in its own test.
beforeAll(async () => {
  db = await createTestDb()
  auth = createAuth(db, options)
  const ids: Record<string, string> = {}
  for (const person of [owner, admin, member, loner, founder])
    ids[person.email] = (await auth.api.signUpEmail({ body: person })).user.id

  const created = await auth.api.createOrganization({
    body: { name: 'Lovelace Ltd', slug: 'lovelace' },
    headers: await signIn(owner),
  })
  organizationId = String(created?.id)
  await auth.api.addMember({ body: { userId: ids[admin.email] ?? '', role: 'admin', organizationId } })
  await auth.api.addMember({ body: { userId: ids[member.email] ?? '', role: 'member', organizationId } })
}, SLOW)
afterAll(() => db.$client.close())

describe('accessControl and accessRoles', () => {
  test("hold Better Auth's default statements, plus user", () => {
    expect(accessControl.statements).toEqual(STATEMENTS)
    for (const [resource, actions] of Object.entries(defaultStatements))
      expect(STATEMENTS[resource as keyof typeof STATEMENTS]).toEqual(actions as never)
    expect(Object.keys(STATEMENTS).sort()).toEqual([...Object.keys(defaultStatements), 'user'].sort())
  })

  test("grant each role exactly ROLE_GRANTS: Better Auth's default role, plus user for owner and admin", () => {
    expect(Object.keys(accessRoles).sort()).toEqual([...ROLES].sort())
    for (const role of ROLES) {
      expect(accessRoles[role].statements).toEqual(ROLE_GRANTS[role] as never)
      const { user, ...organizationGrants } = ROLE_GRANTS[role] as Record<string, readonly string[]>
      expect(organizationGrants).toEqual(defaultRoles[role].statements as never)
      expect(user ?? []).toEqual(role === 'member' ? [] : ['list', 'read', 'create', 'update', 'delete'])
    }
  })
})

describe('createAuth: the organization plugin', () => {
  test('any signed-in user creates an organization and becomes its owner, with it active', async () => {
    const headers = await signIn(founder)
    const created = await auth.api.createOrganization({ body: { name: 'Cleo Co', slug: 'cleo-co' }, headers })
    const active = await auth.api.getActiveMember({ headers })
    expect(active).toMatchObject({ organizationId: created?.id, role: 'owner' })
  })

  test('refuses an invitation from a member, and accepts one from an admin', async () => {
    const body = { email: 'guest@example.com', role: 'member' as const, organizationId }

    const asMember = await auth.api.createInvitation({ body, headers: await signIn(member), asResponse: true })
    expect(asMember.status).toBe(403)

    const asAdmin = await auth.api.createInvitation({ body, headers: await signIn(admin), asResponse: true })
    expect(asAdmin.status).toBe(200)
    expect(await asAdmin.json()).toMatchObject({ email: 'guest@example.com', role: 'member' })
  })

  test('answers hasPermission from the role in the active organization', async () => {
    const permissions = { user: ['update'] }
    for (const [person, success] of [
      [owner, true],
      [admin, true],
      [member, false],
    ] as const) {
      const result = await auth.api.hasPermission({ headers: await signIn(person), body: { permissions } })
      expect({ email: person.email, success: result.success }).toEqual({ email: person.email, success })
    }
  })
})

describe('createAuth: a new session', () => {
  test("activates the user's oldest organization", async () => {
    for (const person of [owner, admin, member]) {
      const session = await auth.api.getSession({ headers: await signIn(person) })
      expect({ email: person.email, active: String(session?.session.activeOrganizationId) }).toEqual({
        email: person.email,
        active: organizationId,
      })
    }
  })

  test('stays without an active organization for a user who has none', async () => {
    const session = await auth.api.getSession({ headers: await signIn(loner) })
    expect(session?.session.activeOrganizationId ?? null).toBeNull()
  })
})
