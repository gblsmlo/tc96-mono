import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { platformRoleSchema, roleSchema } from '@tc96/auth-schemas/access'
import * as schema from '@tc96/database/schemas'
import { createTestDb, type TestDb } from '@tc96/database/testing'
import { eq } from 'drizzle-orm'
import { type AuthOptions, createAuth } from '../src'

// The platform admin of Better Auth's `admin` plugin, as `createAuth` configures it: above every organization, it
// lists and bans users and ends their sessions; nobody else reaches `/admin/*`, an organization's owner included, and
// nobody, the platform admin included, impersonates or changes a platform role through the api.

const options = {
  schema,
  secret: 'test-secret-at-least-32-characters-long',
  baseURL: 'http://localhost:3000',
} satisfies AuthOptions

// PGlite boots and migrates in memory, and every sign-up or sign-in hashes with scrypt.
const SLOW = 60_000

let db: TestDb
let auth: ReturnType<typeof createAuth>
const ids: Record<string, string> = {}
let acme: string

const account = (name: string) => ({
  name,
  email: `${name.toLowerCase()}@example.com`,
  password: 'correct horse battery',
})

const idOf = (name: string) => ids[account(name).email] ?? ''

const signIn = async (name: string) => {
  const { email, password } = account(name)
  return auth.api.signInEmail({ body: { email, password }, asResponse: true })
}

const sessionOf = async (name: string) => {
  const res = await signIn(name)
  const cookie = res.headers.get('set-cookie')
  if (!cookie) throw new Error(`setup: no session cookie for ${name}, status ${res.status}`)
  return new Headers({ cookie })
}

const userRow = async (name: string) =>
  (
    await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.id, Number(idOf(name))))
  )[0]

const sessionCount = (name: string) => db.$count(schema.sessions, eq(schema.sessions.userId, Number(idOf(name))))

/** Every `/admin/*` route of the plugin, called as `headers` on `target`: the status each one answers. */
const everyAdminRoute = (headers: Headers, target: string) => {
  const userId = idOf(target)
  const call = { headers, asResponse: true } as const
  return {
    'list-users': () => auth.api.listUsers({ ...call, query: {} }),
    'get-user': () => auth.api.getUser({ ...call, query: { id: userId } }),
    'ban-user': () => auth.api.banUser({ ...call, body: { userId } }),
    'unban-user': () => auth.api.unbanUser({ ...call, body: { userId } }),
    'list-user-sessions': () => auth.api.listUserSessions({ ...call, body: { userId } }),
    'revoke-user-sessions': () => auth.api.revokeUserSessions({ ...call, body: { userId } }),
    'revoke-user-session': () => auth.api.revokeUserSession({ ...call, body: { sessionToken: 'any' } }),
    'set-role': () => auth.api.setRole({ ...call, body: { userId, role: platformRoleSchema.enum.admin } }),
    'create-user': () =>
      auth.api.createUser({ ...call, body: { email: 'made@example.com', password: 'made-password-1', name: 'Made' } }),
    'update-user': () => auth.api.adminUpdateUser({ ...call, body: { userId, data: { name: 'Renamed' } } }),
    'set-user-password': () =>
      auth.api.setUserPassword({ ...call, body: { userId, newPassword: 'another-password-1' } }),
    'remove-user': () => auth.api.removeUser({ ...call, body: { userId } }),
    'impersonate-user': () => auth.api.impersonateUser({ ...call, body: { userId } }),
  }
}

const statuses = async (routes: Record<string, () => Promise<Response>>) => {
  const answered: Record<string, number> = {}
  for (const [route, call] of Object.entries(routes)) answered[route] = (await call()).status
  return answered
}

// Ana is the platform admin and belongs to no organization. Olivia owns Acme, Adam is its admin and Mia a member;
// Gus owns Globex. Bob belongs to none and is the one who gets banned.
beforeAll(async () => {
  db = await createTestDb()
  auth = createAuth(db, options)
  for (const name of ['Ana', 'Olivia', 'Adam', 'Mia', 'Gus', 'Bob'])
    ids[account(name).email] = (await auth.api.signUpEmail({ body: account(name) })).user.id
  await db
    .update(schema.users)
    .set({ role: platformRoleSchema.enum.admin })
    .where(eq(schema.users.id, Number(idOf('Ana'))))
  acme = String(
    (await auth.api.createOrganization({ body: { name: 'Acme', slug: 'acme' }, headers: await sessionOf('Olivia') }))
      ?.id,
  )
  await auth.api.createOrganization({ body: { name: 'Globex', slug: 'globex' }, headers: await sessionOf('Gus') })
  await auth.api.addMember({ body: { userId: idOf('Adam'), role: roleSchema.enum.admin, organizationId: acme } })
  await auth.api.addMember({ body: { userId: idOf('Mia'), role: roleSchema.enum.member, organizationId: acme } })
}, SLOW)
afterAll(() => db.$client.close())

describe('the platform admin', () => {
  test(
    'lists the users of every organization, and of none, and reads one',
    async () => {
      const ana = await sessionOf('Ana')
      const listed = await auth.api.listUsers({ headers: ana, query: { limit: 100 } })
      expect(listed.users.map(({ email }) => email).sort()).toEqual(
        ['Ana', 'Olivia', 'Adam', 'Mia', 'Gus', 'Bob'].map((name) => account(name).email).sort(),
      )
      const one = await auth.api.getUser({ headers: ana, query: { id: idOf('Gus') } })
      expect(one).toMatchObject({ email: account('Gus').email })
    },
    SLOW,
  )

  test(
    "a ban ends the user's sessions and refuses every new one; an unban lets the user in again",
    async () => {
      const bob = await sessionOf('Bob')
      expect(await auth.api.getSession({ headers: bob })).not.toBeNull()
      const ana = await sessionOf('Ana')

      await auth.api.banUser({ headers: ana, body: { userId: idOf('Bob'), banReason: 'spam' } })
      expect(await userRow('Bob')).toMatchObject({ banned: true, banReason: 'spam' })
      expect(await sessionCount('Bob')).toBe(0)
      expect(await auth.api.getSession({ headers: bob })).toBeNull()
      const refused = await signIn('Bob')
      expect(refused.status).toBe(403)
      expect(await refused.json()).toMatchObject({ code: 'BANNED_USER' })
      expect(await sessionCount('Bob')).toBe(0)

      await auth.api.unbanUser({ headers: ana, body: { userId: idOf('Bob') } })
      expect((await signIn('Bob')).status).toBe(200)
    },
    SLOW,
  )

  test(
    'lists the sessions of a user and revokes them',
    async () => {
      await sessionOf('Gus')
      const ana = await sessionOf('Ana')
      const listed = await auth.api.listUserSessions({ headers: ana, body: { userId: idOf('Gus') } })
      expect(listed.sessions.length).toBeGreaterThan(0)
      await auth.api.revokeUserSessions({ headers: ana, body: { userId: idOf('Gus') } })
      expect(await sessionCount('Gus')).toBe(0)
    },
    SLOW,
  )
})

describe('only the platform admin reaches /admin/*', () => {
  test(
    'whoever is not a platform admin, the owner and the admin of an organization included, gets 403 on every route, and nothing changes',
    async () => {
      for (const who of ['Olivia', 'Adam', 'Mia', 'Gus', 'Bob']) {
        const target = who === 'Gus' ? 'Olivia' : 'Gus'
        const before = await userRow(target)
        const answered = await statuses(everyAdminRoute(await sessionOf(who), target))
        expect({ who, answered }).toEqual({
          who,
          answered: Object.fromEntries(Object.keys(answered).map((route) => [route, 403])),
        })
        expect(await userRow(target)).toEqual(before)
        expect(await db.$count(schema.users, eq(schema.users.email, 'made@example.com'))).toBe(0)
      }
    },
    SLOW,
  )

  test(
    'without a session every route answers 401',
    async () => {
      const answered = await statuses(everyAdminRoute(new Headers(), 'Gus'))
      expect(answered).toEqual(Object.fromEntries(Object.keys(answered).map((route) => [route, 401])))
    },
    SLOW,
  )
})

describe('nobody impersonates or changes a platform role through the api, the platform admin included', () => {
  test(
    'the platform admin is refused impersonation, and no impersonating session is written',
    async () => {
      const ana = await sessionOf('Ana')
      const refused = await auth.api.impersonateUser({
        headers: ana,
        body: { userId: idOf('Olivia') },
        asResponse: true,
      })
      expect(refused.status).toBe(403)
      const impersonating = await db.select().from(schema.sessions)
      expect(impersonating.filter(({ impersonatedBy }) => impersonatedBy !== null)).toEqual([])
    },
    SLOW,
  )

  test(
    "the platform admin is refused setting a platform role, by set-role and by update-user, and Olivia's stays user",
    async () => {
      const ana = await sessionOf('Ana')
      const userId = idOf('Olivia')
      const setRole = await auth.api.setRole({
        headers: ana,
        body: { userId, role: platformRoleSchema.enum.admin },
        asResponse: true,
      })
      expect(setRole.status).toBe(403)
      const updated = await auth.api.adminUpdateUser({
        headers: ana,
        body: { userId, data: { role: platformRoleSchema.enum.admin } },
        asResponse: true,
      })
      expect(updated.status).toBe(403)
      expect((await userRow('Olivia'))?.role).toBe(platformRoleSchema.enum.user)
    },
    SLOW,
  )

  test(
    'the sign-up gives every new user the user role, whatever the body says, and a user cannot set their own',
    async () => {
      const climber = { ...account('Climber'), role: platformRoleSchema.enum.admin }
      const refused = await auth.api.signUpEmail({ body: climber, asResponse: true })
      expect(refused.status).toBe(400)
      expect(await refused.json()).toMatchObject({ code: 'FIELD_NOT_ALLOWED' })
      expect(await db.$count(schema.users, eq(schema.users.email, climber.email))).toBe(0)
      const plain = await auth.api.signUpEmail({ body: account('Newcomer') })
      expect(
        (
          await db
            .select()
            .from(schema.users)
            .where(eq(schema.users.id, Number(plain.user.id)))
        )[0]?.role,
      ).toBe(platformRoleSchema.enum.user)

      const bob = await sessionOf('Bob')
      const selfUpdate = await auth.api.updateUser({
        headers: bob,
        body: { role: platformRoleSchema.enum.admin } as never,
        asResponse: true,
      })
      expect(selfUpdate.status).toBe(400)
      expect((await userRow('Bob'))?.role).toBe(platformRoleSchema.enum.user)
    },
    SLOW,
  )

  test(
    'the platform admin gets nothing inside an organization it is not a member of',
    async () => {
      const ana = await sessionOf('Ana')
      const listed = await auth.api.listMembers({ headers: ana, query: { organizationId: acme }, asResponse: true })
      expect(listed.status).toBe(403)
      const created = await auth.api.createTeam({
        headers: ana,
        body: { name: 'Intrusion', organizationId: acme },
        asResponse: true,
      })
      expect(created.status).toBe(403)
    },
    SLOW,
  )
})
