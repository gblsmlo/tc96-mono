import { afterAll, beforeAll, expect, test } from 'bun:test'
import { createAuth } from '@tc96/auth-config'
import { roleSchema } from '@tc96/auth-schemas/access'
import * as schema from '@tc96/database/schemas'
import { users } from '@tc96/database/schemas'
import { createTestDb } from '@tc96/database/testing'
import { eq } from 'drizzle-orm'
import { createApiApp } from '../src/app'
import { createOrganization, testAllowedOrigins } from './test-auth'

// Regression of L3b (AUTHZ-01) with AUTH-03's password reset: an admin of organization A must not be able to take
// over the owner of organization B, a member of A too, by changing that owner's email through `PATCH /users/:id` and
// then resetting the password at an address the attacker reads. The review of PR #95 proved the chain end to end
// before #96; since #96, `PATCH /users/:id` takes `name` only, and every later step of the chain must fail.
// The real `createAuth`, with fake senders that keep what they were handed.

type Link = { kind: 'verification' | 'reset'; email: string; url: string; token: string }
const outbox: Link[] = []
const senders = {
  sendVerificationEmail: async ({ user, url, token }: { user: { email: string }; url: string; token: string }) =>
    void outbox.push({ kind: 'verification', email: user.email, url, token }),
  sendResetPassword: async ({ user, url, token }: { user: { email: string }; url: string; token: string }) =>
    void outbox.push({ kind: 'reset', email: user.email, url, token }),
  sendInvitationEmail: async () => {},
}

let db: Awaited<ReturnType<typeof createTestDb>>
let app: ReturnType<typeof createApiApp>
beforeAll(async () => {
  db = await createTestDb()
  const auth = createAuth(db, {
    schema,
    secret: 'test-secret-at-least-32-characters-long',
    baseURL: 'http://localhost:3000',
    trustedOrigins: ['http://localhost:3000'],
    ...senders,
  })
  app = createApiApp({ db, allowedOrigins: testAllowedOrigins, auth, log: () => {} })
}, 60_000)
afterAll(() => db.$client.close())

const call = (path: string, { method = 'POST', body, cookie }: { method?: string; body?: unknown; cookie?: string }) =>
  app.handle(
    new Request(`http://localhost${path}`, {
      method,
      headers: { 'content-type': 'application/json', origin: 'http://localhost:3000', ...(cookie && { cookie }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  )
const cookieOf = (res: Response) =>
  res.headers
    .getSetCookie()
    .map((cookie) => cookie.split(';')[0])
    .join('; ')

const PASSWORD = 'correct horse battery'
const signIn = (email: string, password = PASSWORD) => call('/api/auth/sign-in/email', { body: { email, password } })

/** Signs up through the api and opens the verification link the fake sender got: the session cookie it sets. */
const signUpVerified = async (name: string, email: string) => {
  expect((await call('/api/auth/sign-up/email', { body: { name, email, password: PASSWORD } })).status).toBe(200)
  const link = outbox.findLast((message) => message.kind === 'verification' && message.email === email)
  if (!link) throw new Error(`setup: no verification link for ${email}`)
  const cookie = cookieOf(await app.handle(new Request(link.url)))
  if (!cookie.includes('session_token')) throw new Error(`setup: ${email} not signed in by the link`)
  return cookie
}

/** Invites `email` into `organizationId` as `role` and accepts it as `cookie`. */
const join = async (owner: string, organizationId: string, email: string, role: string, cookie: string) => {
  const invited = await call('/api/auth/organization/invite-member', {
    body: { email, role, organizationId },
    cookie: owner,
  })
  expect(invited.status).toBe(200)
  const invitationId = String(((await invited.json()) as { id: string | number }).id)
  expect((await call('/api/auth/organization/accept-invitation', { body: { invitationId }, cookie })).status).toBe(200)
}

test('an admin of organization A cannot take over the owner of organization B through an email change and a reset', async () => {
  const ownerOfA = await signUpVerified('Olga', 'olga@a.test')
  const organizationA = await createOrganization(app, ownerOfA, 'org-a')
  const victim = await signUpVerified('Vic', 'vic@b.test')
  const organizationB = await createOrganization(app, victim, 'org-b')
  const attacker = await signUpVerified('Mallory', 'mallory@a.test')
  await join(ownerOfA, organizationA, 'mallory@a.test', roleSchema.enum.admin, attacker)
  await join(ownerOfA, organizationA, 'vic@b.test', roleSchema.enum.member, victim)
  const [before] = await db.select().from(users).where(eq(users.email, 'vic@b.test'))
  if (!before) throw new Error('setup: no victim row')

  // A new sign-in activates organization A for the attacker, where the role is admin (`user:update`).
  const attackerInA = cookieOf(await signIn('mallory@a.test'))
  const patch = await call(`/users/${before.id}`, {
    method: 'PATCH',
    body: { email: 'attacker@evil.test' },
    cookie: attackerInA,
  })
  expect(patch.status).toBe(422)
  const [after] = await db.select().from(users).where(eq(users.id, before.id))
  expect(after).toMatchObject({ email: 'vic@b.test', emailVerified: true })

  // A reset asked for the attacker's address finds no user: the same answer, and nothing reaches the sender.
  const resetsBefore = outbox.filter(({ kind }) => kind === 'reset').length
  const reset = await call('/api/auth/request-password-reset', { body: { email: 'attacker@evil.test' } })
  expect(reset.status).toBe(200)
  expect(outbox.filter(({ kind }) => kind === 'reset')).toHaveLength(resetsBefore)

  // Nobody signs in as the attacker's address, and the owner of B still signs in, still the owner of B.
  expect((await signIn('attacker@evil.test', 'attacker-chosen-pass')).status).toBe(401)
  const victimAgain = await signIn('vic@b.test')
  expect(victimAgain.status).toBe(200)
  const full = await call(`/api/auth/organization/get-full-organization?organizationId=${organizationB}`, {
    method: 'GET',
    cookie: cookieOf(victimAgain),
  })
  expect(full.status).toBe(200)
  const members = ((await full.json()) as { members: { userId: string | number; role: string }[] }).members
  expect(members.map(({ userId, role }) => ({ userId: Number(userId), role }))).toEqual([
    { userId: before.id, role: roleSchema.enum.owner },
  ])
}, 60_000)
