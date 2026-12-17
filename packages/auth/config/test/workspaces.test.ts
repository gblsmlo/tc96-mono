import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { type Role, roleSchema } from '@tc96/auth-schemas/access'
import * as schema from '@tc96/database/schemas'
import { createTestDb, type TestDb } from '@tc96/database/testing'
import { eq } from 'drizzle-orm'
import { type AuthOptions, createAuth } from '../src'

// Workspaces are the organization plugin's teams, as `createAuth` turns them on: who creates, renames and deletes one,
// who puts a member in one and takes one out, and that each list and each write stays inside the active organization,
// on the test database built from the real migrations.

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

const idOf = (name: string) => ids[account(name).email] ?? ''

const signUp = async (name: string) => {
  const person = account(name)
  ids[person.email] = (await auth.api.signUpEmail({ body: person })).user.id
}

const signIn = async (name: string) => {
  const { email, password } = account(name)
  const res = await auth.api.signInEmail({ body: { email, password }, asResponse: true })
  const cookie = res.headers.get('set-cookie')
  if (!cookie) throw new Error(`setup: no session cookie for ${email}`)
  return new Headers({ cookie })
}

const join = (name: string, role: Role, organizationId: string) =>
  auth.api.addMember({ body: { userId: idOf(name), role, organizationId } })

type Answer = { status: number; body: unknown }

const answer = async (res: Response): Promise<Answer> => ({ status: res.status, body: await res.json() })

// Every write names the organization as a string: the session's active one is a number (see `createAuth`), and the
// plugin compares a team's organization with it by `===`.
const createWorkspace = async (as: string, name: string, organizationId = acme) =>
  answer(await auth.api.createTeam({ body: { name, organizationId }, headers: await signIn(as), asResponse: true }))

const renameWorkspace = async (as: string, teamId: string, name: string, organizationId = acme) =>
  answer(
    await auth.api.updateTeam({
      body: { teamId, data: { name, organizationId } },
      headers: await signIn(as),
      asResponse: true,
    }),
  )

const deleteWorkspace = async (as: string, teamId: string, organizationId = acme) =>
  answer(await auth.api.removeTeam({ body: { teamId, organizationId }, headers: await signIn(as), asResponse: true }))

const putIn = async (as: string, teamId: string, who: string, organizationId = acme) =>
  answer(
    await auth.api.addTeamMember({
      body: { teamId, userId: idOf(who), organizationId },
      headers: await signIn(as),
      asResponse: true,
    }),
  )

const takeOut = async (as: string, teamId: string, who: string, organizationId = acme) =>
  answer(
    await auth.api.removeTeamMember({
      body: { teamId, userId: idOf(who), organizationId },
      headers: await signIn(as),
      asResponse: true,
    }),
  )

const workspaceNames = async (headers: Headers, organizationId?: string) => {
  const res = await auth.api.listOrganizationTeams({
    headers,
    query: organizationId ? { organizationId } : {},
    asResponse: true,
  })
  if (res.status !== 200) return res.status
  return ((await res.json()) as { name: string }[]).map(({ name }) => name).sort()
}

/** The user ids in a workspace, read from the table: what a write did, whoever may list it. */
const inWorkspace = async (teamId: string) =>
  (
    await db
      .select()
      .from(schema.teamMembers)
      .where(eq(schema.teamMembers.teamId, Number(teamId)))
  )
    .map(({ userId }) => String(userId))
    .sort()

const workspaceRow = async (teamId: string) =>
  (
    await db
      .select()
      .from(schema.teams)
      .where(eq(schema.teams.id, Number(teamId)))
  )[0]

const idFrom = ({ body }: Answer) => String((body as { id: string | number }).id)

// Acme: Olivia owns it, Adam is its admin, Mia and Pat are members. Globex: Gus owns it, Gia is a member, and Pat is
// a member too. Otto belongs to no organization.
beforeAll(async () => {
  db = await createTestDb()
  auth = createAuth(db, options)
  for (const name of ['Olivia', 'Adam', 'Mia', 'Pat', 'Gus', 'Gia', 'Otto']) await signUp(name)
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

describe('creating, renaming and deleting a workspace follow ROLE_GRANTS', () => {
  test(
    'a new organization comes with a workspace named after it, with its creator in it',
    async () => {
      expect(await workspaceNames(await signIn('Olivia'))).toEqual(['Acme'])
      const [first] = await db
        .select()
        .from(schema.teams)
        .where(eq(schema.teams.organizationId, Number(acme)))
      expect(await inWorkspace(String(first?.id))).toEqual([idOf('Olivia')])
    },
    SLOW,
  )

  test(
    'an owner and an admin create a workspace in the active organization and join it',
    async () => {
      for (const [who, name] of [
        ['Olivia', 'Sales'],
        ['Adam', 'Support'],
      ] as const) {
        const created = await createWorkspace(who, name)
        expect(created.status).toBe(200)
        expect(created.body).toMatchObject({ name, organizationId: acme })
        expect(await inWorkspace(idFrom(created))).toEqual([idOf(who)])
      }
    },
    SLOW,
  )

  test(
    'a member cannot create a workspace, and nothing is written',
    async () => {
      const before = await db.$count(schema.teams)
      const refused = await createWorkspace('Mia', 'Shadow')
      expect(refused.status).toBe(403)
      expect(refused.body).toMatchObject({ code: 'YOU_ARE_NOT_ALLOWED_TO_CREATE_TEAMS_IN_THIS_ORGANIZATION' })
      expect(await db.$count(schema.teams)).toBe(before)
    },
    SLOW,
  )

  test(
    'an owner and an admin rename a workspace; a member cannot',
    async () => {
      const teamId = idFrom(await createWorkspace('Olivia', 'Marketing'))
      expect((await renameWorkspace('Adam', teamId, 'Growth')).status).toBe(200)
      expect((await renameWorkspace('Olivia', teamId, 'Brand')).status).toBe(200)
      const refused = await renameWorkspace('Mia', teamId, 'Mine')
      expect(refused.status).toBe(403)
      expect((await workspaceRow(teamId))?.name).toBe('Brand')
    },
    SLOW,
  )

  test(
    'an owner and an admin delete a workspace; a member cannot',
    async () => {
      const first = idFrom(await createWorkspace('Olivia', 'Temp A'))
      const second = idFrom(await createWorkspace('Olivia', 'Temp B'))
      const refused = await deleteWorkspace('Mia', first)
      expect(refused.status).toBe(403)
      expect(await workspaceRow(first)).toBeDefined()
      expect((await deleteWorkspace('Adam', first)).status).toBe(200)
      expect((await deleteWorkspace('Olivia', second)).status).toBe(200)
      expect(await workspaceRow(first)).toBeUndefined()
      expect(await workspaceRow(second)).toBeUndefined()
    },
    SLOW,
  )
})

describe('putting a member in a workspace and taking one out follow ROLE_GRANTS', () => {
  test(
    'an owner and an admin put a member of the organization in a workspace and take them out',
    async () => {
      const teamId = idFrom(await createWorkspace('Olivia', 'Ops'))
      expect((await putIn('Olivia', teamId, 'Mia')).status).toBe(200)
      expect((await putIn('Adam', teamId, 'Pat')).status).toBe(200)
      expect(await inWorkspace(teamId)).toEqual([idOf('Olivia'), idOf('Mia'), idOf('Pat')].sort())
      expect((await takeOut('Adam', teamId, 'Mia')).status).toBe(200)
      expect((await takeOut('Olivia', teamId, 'Pat')).status).toBe(200)
      expect(await inWorkspace(teamId)).toEqual([idOf('Olivia')])
    },
    SLOW,
  )

  test(
    'a member puts nobody in a workspace and takes nobody out, themself included',
    async () => {
      const teamId = idFrom(await createWorkspace('Olivia', 'Finance'))
      await putIn('Olivia', teamId, 'Pat')
      for (const who of ['Mia', 'Pat']) {
        const added = await putIn('Mia', teamId, who)
        expect(added.status).toBe(403)
        expect(added.body).toMatchObject({ code: 'YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_TEAM_MEMBER' })
      }
      const removed = await takeOut('Pat', teamId, 'Pat')
      expect(removed.status).toBe(403)
      expect(removed.body).toMatchObject({ code: 'YOU_ARE_NOT_ALLOWED_TO_REMOVE_A_TEAM_MEMBER' })
      expect(await inWorkspace(teamId)).toEqual([idOf('Olivia'), idOf('Pat')].sort())
    },
    SLOW,
  )

  test(
    'someone outside the organization is not put in a workspace, by an owner either',
    async () => {
      const teamId = idFrom(await createWorkspace('Olivia', 'Legal'))
      for (const outsider of ['Otto', 'Gia']) {
        const refused = await putIn('Olivia', teamId, outsider)
        expect(refused.status).toBe(400)
        expect(refused.body).toMatchObject({ code: 'USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION' })
      }
      expect(await inWorkspace(teamId)).toEqual([idOf('Olivia')])
    },
    SLOW,
  )
})

describe('workspaces stay inside the active organization', () => {
  test(
    'the list shows only the workspaces of the active organization, and follows the switch',
    async () => {
      const gus = await signIn('Gus')
      await auth.api.createTeam({ body: { name: 'Globex Lab', organizationId: globex }, headers: gus })
      expect(await workspaceNames(gus)).toEqual(['Globex', 'Globex Lab'])

      // Pat is a member of both: a new session activates Acme, the oldest; the switch makes Globex active.
      const pat = await signIn('Pat')
      const acmeNames = await workspaceNames(pat)
      expect(acmeNames).toContain('Acme')
      expect(acmeNames).not.toContain('Globex')
      await auth.api.setActiveOrganization({ body: { organizationId: globex }, headers: pat })
      expect(await workspaceNames(pat)).toEqual(['Globex', 'Globex Lab'])
    },
    SLOW,
  )

  test(
    'the workspaces of another organization, asked by id, are refused to whoever is not its member',
    async () => {
      expect(await workspaceNames(await signIn('Olivia'), globex)).toBe(403)
      expect(await workspaceNames(await signIn('Otto'), acme)).toBe(403)
    },
    SLOW,
  )

  test(
    "an owner does not rename, delete or fill another organization's workspace, named by id",
    async () => {
      const lab = idFrom(await createWorkspace('Gus', 'Globex Vault', globex))
      // Through the owner's own organization, the workspace is not found there; through the other one, the owner is
      // not its member.
      for (const organizationId of [acme, globex]) {
        expect((await renameWorkspace('Olivia', lab, 'Taken', organizationId)).status).toBeOneOf([400, 403])
        expect((await deleteWorkspace('Olivia', lab, organizationId)).status).toBeOneOf([400, 403])
        expect((await putIn('Olivia', lab, 'Pat', organizationId)).status).toBeOneOf([400, 403])
      }
      expect(await workspaceRow(lab)).toMatchObject({ name: 'Globex Vault' })
      expect(await inWorkspace(lab)).toEqual([idOf('Gus')])
    },
    SLOW,
  )

  test(
    'the members of a workspace are listed only to someone in it',
    async () => {
      const teamId = idFrom(await createWorkspace('Olivia', 'Board'))
      await putIn('Olivia', teamId, 'Mia')
      const listed = (as: Headers) => auth.api.listTeamMembers({ query: { teamId }, headers: as, asResponse: true })
      const inside = await listed(await signIn('Mia'))
      expect(inside.status).toBe(200)
      expect(
        ((await inside.json()) as { userId: string | number }[]).map(({ userId }) => String(userId)).sort(),
      ).toEqual([idOf('Olivia'), idOf('Mia')].sort())
      for (const outside of ['Pat', 'Gus', 'Otto']) expect((await listed(await signIn(outside))).status).not.toBe(200)
    },
    SLOW,
  )
})
