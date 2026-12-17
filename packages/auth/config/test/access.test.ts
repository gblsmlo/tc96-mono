import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import {
  PLATFORM_ROLE_GRANTS,
  PLATFORM_ROLES,
  PLATFORM_STATEMENTS,
  type PlatformResource,
  platformRoleCan,
  ROLE_GRANTS,
  ROLES,
  type Resource,
  roleCan,
  STATEMENTS,
} from '@tc96/auth-schemas/access'
import * as schema from '@tc96/database/schemas'
import { eq } from 'drizzle-orm'
import { createTestDb, type TestDb } from '@tc96/database/testing'
import { defaultStatements as defaultPlatformStatements } from 'better-auth/plugins/admin/access'
import { defaultRoles, defaultStatements } from 'better-auth/plugins/organization/access'
import {
  accessControl,
  accessRoles,
  createAuth,
  type AuthOptions,
  platformAccessControl,
  platformAccessRoles,
} from '../src'
import { managesSomething, pickActiveMembership } from '../src/active-organization'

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
const split = account('Sam')
const plain = account('Pat')

let db: TestDb
let auth: ReturnType<typeof createAuth>
let organizationId: string
let secondId: string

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
  for (const person of [owner, admin, member, loner, founder, split, plain])
    ids[person.email] = (await auth.api.signUpEmail({ body: person })).user.id

  const created = await auth.api.createOrganization({
    body: { name: 'Lovelace Ltd', slug: 'lovelace' },
    headers: await signIn(owner),
  })
  organizationId = String(created?.id)
  await auth.api.addMember({ body: { userId: ids[admin.email] ?? '', role: 'admin', organizationId } })
  await auth.api.addMember({ body: { userId: ids[member.email] ?? '', role: 'member', organizationId } })

  // A second, newer organization of the same owner: `split` is a member of the first and an admin here, `plain` a
  // member of both.
  const second = await auth.api.createOrganization({
    body: { name: 'Babbage Ltd', slug: 'babbage', userId: ids[owner.email] },
  })
  secondId = String(second?.id)
  await auth.api.addMember({ body: { userId: ids[split.email] ?? '', role: 'member', organizationId } })
  await auth.api.addMember({ body: { userId: ids[split.email] ?? '', role: 'admin', organizationId: secondId } })
  await auth.api.addMember({ body: { userId: ids[plain.email] ?? '', role: 'member', organizationId } })
  await auth.api.addMember({ body: { userId: ids[plain.email] ?? '', role: 'member', organizationId: secondId } })
}, SLOW)
afterAll(() => db.$client.close())

describe('accessControl and accessRoles', () => {
  test("hold Better Auth's default statements, plus user and task", () => {
    expect(accessControl.statements).toEqual(STATEMENTS)
    for (const [resource, actions] of Object.entries(defaultStatements))
      expect(STATEMENTS[resource as keyof typeof STATEMENTS]).toEqual(actions as never)
    expect(Object.keys(STATEMENTS).sort()).toEqual([...Object.keys(defaultStatements), 'user', 'task'].sort())
  })

  test("grant each role exactly ROLE_GRANTS: Better Auth's default role, plus user for owner and admin, and task for all", () => {
    expect(Object.keys(accessRoles).sort()).toEqual([...ROLES].sort())
    for (const role of ROLES) {
      expect(accessRoles[role].statements).toEqual(ROLE_GRANTS[role] as never)
      const { user, task, ...organizationGrants } = ROLE_GRANTS[role] as Record<string, readonly string[]>
      expect(organizationGrants).toEqual(defaultRoles[role].statements as never)
      expect(user ?? []).toEqual(role === 'member' ? [] : ['list', 'read', 'create', 'update', 'delete'])
      expect(task ?? []).toEqual(['list', 'read', 'create', 'update'])
    }
  })
})

describe('the organization matrix, as Better Auth authorizes it', () => {
  test('every role is authorized exactly the actions roleCan answers, on every resource', () => {
    for (const role of ROLES)
      for (const [resource, actions] of Object.entries(STATEMENTS))
        for (const action of actions) {
          const authorized = accessRoles[role].authorize({ [resource]: [action] }).success
          expect({ role, resource, action, authorized }).toEqual({
            role,
            resource,
            action,
            authorized: roleCan(role, resource as Resource, action as never),
          })
        }
  })
})

describe('platformAccessControl and platformAccessRoles', () => {
  test("hold Better Auth's default statements of the admin plugin, and nothing else", () => {
    expect(platformAccessControl.statements).toEqual(PLATFORM_STATEMENTS)
    expect(PLATFORM_STATEMENTS).toEqual(defaultPlatformStatements as never)
  })

  test('grant each platform role exactly PLATFORM_ROLE_GRANTS', () => {
    expect(Object.keys(platformAccessRoles).sort()).toEqual([...PLATFORM_ROLES].sort())
    for (const role of PLATFORM_ROLES)
      expect(platformAccessRoles[role].statements).toEqual(PLATFORM_ROLE_GRANTS[role] as never)
  })

  test('the admin plugin answers each platform role exactly what platformRoleCan answers, on every action', async () => {
    for (const role of PLATFORM_ROLES)
      for (const [resource, actions] of Object.entries(PLATFORM_STATEMENTS))
        for (const action of actions) {
          const { success } = await auth.api.userHasPermission({
            body: { role, permissions: { [resource]: [action] } },
          })
          expect({ role, resource, action, success }).toEqual({
            role,
            resource,
            action,
            success: platformRoleCan(role, resource as PlatformResource, action as never),
          })
        }
  })
})

describe('createAuth: options.organization', () => {
  test('a key given there wins over the default: allowUserToCreateOrganization false refuses a new organization', async () => {
    const closed = createAuth(db, { ...options, organization: { allowUserToCreateOrganization: false } })
    const res = await closed.api.createOrganization({
      body: { name: 'Closed Ltd', slug: 'closed' },
      headers: await signIn(loner),
      asResponse: true,
    })
    expect(res.status).toBe(403)
    expect(await db.$count(schema.organizations, eq(schema.organizations.slug, 'closed'))).toBe(0)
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

  test('with two organizations, prefers the oldest where the role manages something, else the oldest', async () => {
    const active = async (person: { email: string; password: string }) =>
      String((await auth.api.getSession({ headers: await signIn(person) }))?.session.activeOrganizationId)
    // Owner of both: the oldest.
    expect(await active(owner)).toBe(organizationId)
    // A member of the oldest and an admin of the newer one: the newer one, where the admin screens work.
    expect(await active(split)).toBe(secondId)
    // A member of both: the oldest.
    expect(await active(plain)).toBe(organizationId)
  })
})

describe('pickActiveMembership', () => {
  const at = '2026-11-15T10:00:00.000Z'
  const later = '2026-11-15T11:00:00.000Z'

  test('breaks a tie on createdAt by id, whatever order the rows come in', () => {
    const a = { id: 7, organizationId: 70, role: 'member', createdAt: at }
    const b = { id: 3, organizationId: 30, role: 'member', createdAt: at }
    expect(pickActiveMembership([a, b])).toBe(b)
    expect(pickActiveMembership([b, a])).toBe(b)
  })

  test('prefers a managing role over an older plain membership, and the oldest managing one among several', () => {
    const plainOld = { id: 1, organizationId: 10, role: 'member', createdAt: at }
    const adminNew = { id: 5, organizationId: 50, role: 'admin', createdAt: later }
    const ownerNew = { id: 4, organizationId: 40, role: 'owner', createdAt: later }
    expect(pickActiveMembership([plainOld, adminNew, ownerNew])).toBe(ownerNew)
    expect(pickActiveMembership([plainOld])).toBe(plainOld)
    expect(pickActiveMembership([])).toBeUndefined()
  })

  test('managesSomething: owner and admin, a comma-separated role with one of them; not member or an unknown role', () => {
    expect(['owner', 'admin', 'member,admin', 'member', 'auditor', ''].map(managesSomething)).toEqual([
      true,
      true,
      true,
      false,
      false,
      false,
    ])
  })
})
