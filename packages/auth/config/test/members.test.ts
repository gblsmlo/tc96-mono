import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { ROLES, type Role, roleCan, roleSchema } from '@tc96/auth-schemas/access'
import * as schema from '@tc96/database/schemas'
import { createTestDb, type TestDb } from '@tc96/database/testing'
import { type AuthOptions, createAuth } from '../src'

// The members of an organization through the organization plugin as `createAuth` configures it: the list reads only
// the active organization, and changing a role or removing a member follows `ROLE_GRANTS`, on the test database built
// from the real migrations.

const options = {
  schema,
  secret: 'test-secret-at-least-32-characters-long',
  baseURL: 'http://localhost:3000',
} satisfies AuthOptions

// PGlite boots and migrates in memory, and every sign-up or sign-in hashes with scrypt.
const SLOW = 60_000

const { owner, admin, member } = roleSchema.enum

let db: TestDb
let auth: ReturnType<typeof createAuth>
const ids: Record<string, string> = {}
let acme: string
let globex: string

const account = (name: string) => ({
  name,
  email: `${name.toLowerCase()}@example.com`,
  password: 'correct horse battery',
})

const signUp = async (name: string) => {
  const person = account(name)
  ids[person.email] = (await auth.api.signUpEmail({ body: person })).user.id
  return person
}

const signIn = async (name: string) => {
  const { email, password } = account(name)
  const res = await auth.api.signInEmail({ body: { email, password }, asResponse: true })
  const cookie = res.headers.get('set-cookie')
  if (!cookie) throw new Error(`setup: no session cookie for ${email}`)
  return new Headers({ cookie })
}

const join = async (name: string, role: Role, organizationId: string) => {
  const added = await auth.api.addMember({ body: { userId: ids[account(name).email] ?? '', role, organizationId } })
  return String(added?.id)
}

const emailsIn = async (headers: Headers, organizationId?: string) => {
  const res = await auth.api.listMembers({ headers, query: organizationId ? { organizationId } : {}, asResponse: true })
  if (res.status !== 200) return res.status
  const { members } = (await res.json()) as { members: { user: { email: string } }[] }
  return members.map(({ user }) => user.email).sort()
}

/** The role each member holds in Acme, by email, as its owner reads them. */
const acmeRoles = async () => {
  const { members } = await auth.api.listMembers({ query: { organizationId: acme }, headers: await signIn('Olivia') })
  return Object.fromEntries(members.map(({ user, role }) => [user.email, role]))
}

// Acme: Olivia owns it, Adam is its admin, Mia a member. Globex: Gus owns it, Gia is a member. Pat is a member of
// both, and Acme is Pat's oldest organization, the one a new session activates.
beforeAll(async () => {
  db = await createTestDb()
  auth = createAuth(db, options)
  for (const name of ['Olivia', 'Adam', 'Mia', 'Gus', 'Gia', 'Pat']) await signUp(name)
  acme = String(
    (await auth.api.createOrganization({ body: { name: 'Acme', slug: 'acme' }, headers: await signIn('Olivia') }))?.id,
  )
  globex = String(
    (await auth.api.createOrganization({ body: { name: 'Globex', slug: 'globex' }, headers: await signIn('Gus') }))?.id,
  )
  await join('Adam', admin, acme)
  await join('Mia', member, acme)
  await join('Pat', member, acme)
  await join('Gia', member, globex)
  await join('Pat', member, globex)
}, SLOW)
afterAll(() => db.$client.close())

describe('the member list', () => {
  test(
    'shows only the members of the active organization, to each of its roles',
    async () => {
      const acmeEmails = ['adam@example.com', 'mia@example.com', 'olivia@example.com', 'pat@example.com']
      for (const name of ['Olivia', 'Adam', 'Mia']) expect(await emailsIn(await signIn(name))).toEqual(acmeEmails)
      expect(await emailsIn(await signIn('Gus'))).toEqual(['gia@example.com', 'gus@example.com', 'pat@example.com'])
    },
    SLOW,
  )

  test(
    'follows the switch: a member of two organizations sees the members of the one made active',
    async () => {
      const headers = await signIn('Pat')
      expect(await emailsIn(headers)).toContain('olivia@example.com')
      await auth.api.setActiveOrganization({ body: { organizationId: globex }, headers })
      const emails = await emailsIn(headers)
      expect(emails).toContain('gus@example.com')
      expect(emails).not.toContain('olivia@example.com')
    },
    SLOW,
  )

  test(
    'refuses another organization named by id to someone who is not its member',
    async () => {
      expect(await emailsIn(await signIn('Olivia'), globex)).toBe(403)
    },
    SLOW,
  )
})

describe('changing a role and removing a member follow ROLE_GRANTS', () => {
  const actors = [
    ['Olivia', owner],
    ['Adam', admin],
    ['Mia', member],
  ] as const

  test(
    'only a role with member:update changes the role of a member',
    async () => {
      for (const [actor, role] of actors) {
        const target = await signUp(`Target-update-${role}`)
        const memberId = await join(target.name, member, acme)
        const res = await auth.api.updateMemberRole({
          body: { memberId, role: admin, organizationId: acme },
          headers: await signIn(actor),
          asResponse: true,
        })
        const allowed = roleCan(role, 'member', 'update')
        expect({ role, ok: res.ok, now: (await acmeRoles())[target.email] }).toEqual({
          role,
          ok: allowed,
          now: allowed ? admin : member,
        })
      }
    },
    SLOW,
  )

  test(
    'only a role with member:delete removes a member',
    async () => {
      for (const [actor, role] of actors) {
        const target = await signUp(`Target-remove-${role}`)
        const memberId = await join(target.name, member, acme)
        const res = await auth.api.removeMember({
          body: { memberIdOrEmail: memberId, organizationId: acme },
          headers: await signIn(actor),
          asResponse: true,
        })
        const allowed = roleCan(role, 'member', 'delete')
        expect({ role, ok: res.ok, stays: target.email in (await acmeRoles()) }).toEqual({
          role,
          ok: allowed,
          stays: !allowed,
        })
      }
    },
    SLOW,
  )

  test(
    'a role with the grant still acts only on a member of its active organization',
    async () => {
      const giaId = String(
        (await auth.api.listMembers({ query: { organizationId: globex }, headers: await signIn('Gus') })).members.find(
          ({ user }) => user.email === 'gia@example.com',
        )?.id,
      )
      const headers = await signIn('Adam')
      const update = await auth.api.updateMemberRole({
        body: { memberId: giaId, role: admin },
        headers,
        asResponse: true,
      })
      const remove = await auth.api.removeMember({ body: { memberIdOrEmail: giaId }, headers, asResponse: true })
      expect([update.status, remove.status]).not.toContain(200)
      expect(await emailsIn(await signIn('Gus'))).toContain('gia@example.com')
    },
    SLOW,
  )

  // The admin names the organization on every write because of this: the session's active organization is a number
  // (see `createAuth`), the member's a string, and the plugin compares them by `===`. When this fails, Better Auth
  // fixed it, and the admin may stop sending `organizationId`.
  test(
    'without organizationId, the plugin refuses even the owner: the trap the admin works around',
    async () => {
      const target = await signUp('Target-trap')
      const memberId = await join(target.name, member, acme)
      const headers = await signIn('Olivia')
      const update = await auth.api.updateMemberRole({ body: { memberId, role: admin }, headers, asResponse: true })
      const remove = await auth.api.removeMember({ body: { memberIdOrEmail: memberId }, headers, asResponse: true })
      expect([update.status, remove.status]).toEqual([403, 400])
    },
    SLOW,
  )

  test('every role of ROLE_GRANTS is covered here', () => {
    expect(actors.map(([, role]) => role).sort()).toEqual([...ROLES].sort())
  })
})
