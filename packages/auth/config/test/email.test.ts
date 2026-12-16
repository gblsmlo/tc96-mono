import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, setSystemTime, test } from 'bun:test'
import { and, eq } from 'drizzle-orm'
import { createAuth, type AuthOptions, type InvitationEmailSender } from '../src'
import * as schema from '@tc96/database/schemas'
import { members, users } from '@tc96/database/schemas'
import { createTestDb, type TestDb } from '@tc96/database/testing'

// The email senders of createAuth (AUTH-03), with a fake sender that keeps what it was handed: verification before
// sign-in, password reset, organization invitations, and today's behaviour without any sender. Every call goes
// through `auth.handler`, as a browser's would, so the statuses are the ones the api answers.

const BASE_URL = 'http://localhost:3000'

const base = {
  schema,
  secret: 'test-secret-at-least-32-characters-long',
  baseURL: BASE_URL,
} satisfies AuthOptions

type Link = { email: string; url: string; token: string }
type Invitation = Parameters<InvitationEmailSender>[0]

/** A fake sender: every message createAuth hands it, by kind, newest last. */
const createOutbox = () => {
  const outbox = { verification: [] as Link[], reset: [] as Link[], invitation: [] as Invitation[] }
  const senders = {
    sendVerificationEmail: async ({ user, url, token }) => {
      outbox.verification.push({ email: user.email, url, token })
    },
    sendResetPassword: async ({ user, url, token }) => {
      outbox.reset.push({ email: user.email, url, token })
    },
    sendInvitationEmail: async (invitation) => {
      outbox.invitation.push(invitation)
    },
  } satisfies Partial<AuthOptions>
  const lastLink = (kind: 'verification' | 'reset', email: string) => {
    const link = outbox[kind].findLast((message) => message.email === email)
    if (!link) throw new Error(`setup: no ${kind} email for ${email}`)
    return link
  }
  return { outbox, senders, lastLink }
}

type Auth = ReturnType<typeof createAuth>

/** One request to `/api/auth/*` of `auth`, as JSON, with the session `cookie` when given. */
const call = (auth: Auth, path: string, { body, cookie }: { body?: unknown; cookie?: string } = {}) =>
  auth.handler(
    new Request(`${BASE_URL}/api/auth${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'content-type': 'application/json', ...(cookie && { cookie }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  )

/** Opens a link a sender got (`GET`, no redirect followed), with the session `cookie` when given. */
const open = (auth: Auth, url: string, cookie?: string) =>
  auth.handler(new Request(url, { headers: cookie ? { cookie } : {} }))

/** The `cookie` header a browser sends back after `res`: the `name=value` of each `set-cookie`, or `''`. */
const cookieOf = (res: Response) =>
  res.headers
    .getSetCookie()
    .map((cookie) => cookie.split(';')[0])
    .join('; ')

const errorCode = async (res: Response) => ((await res.json()) as { code?: string }).code

let serial = 0
const account = () => {
  serial += 1
  return { name: `Person ${serial}`, email: `person${serial}@example.com`, password: `correct horse ${serial}` }
}
type Account = ReturnType<typeof account>

const signIn = (auth: Auth, { email, password }: Account) => call(auth, '/sign-in/email', { body: { email, password } })

// PGlite boots and migrates in memory, and every sign-up or sign-in hashes with scrypt: under a loaded machine that
// passes Bun's default 5 s.
const SLOW = 30_000

let db: TestDb
beforeAll(async () => {
  db = await createTestDb()
}, SLOW)
afterAll(() => db.$client.close())

let mail: ReturnType<typeof createOutbox>
let auth: Auth
beforeEach(() => {
  mail = createOutbox()
  auth = createAuth(db, { ...base, ...mail.senders })
})

/** Signs `person` up through `auth` and opens the verification link: answers the session cookie it sets. */
const signUpVerified = async (person: Account) => {
  expect((await call(auth, '/sign-up/email', { body: person })).status).toBe(200)
  const verified = await open(auth, mail.lastLink('verification', person.email).url)
  const cookie = cookieOf(verified)
  if (!cookie) throw new Error(`setup: the verification link signed ${person.email} in with no cookie`)
  return cookie
}

describe('with sendVerificationEmail', () => {
  test(
    'sign-up hands a link to the sender, and the email signs in only once the link is opened',
    async () => {
      const ada = account()

      const signUp = await call(auth, '/sign-up/email', { body: ada })
      expect(signUp.status).toBe(200)
      expect(cookieOf(signUp)).not.toContain('session_token')
      expect(((await signUp.json()) as { token: string | null }).token).toBeNull()

      const link = mail.lastLink('verification', ada.email)
      expect(link.url).toStartWith(`${BASE_URL}/api/auth/verify-email?token=${link.token}`)

      const refused = await signIn(auth, ada)
      expect(refused.status).toBe(403)
      expect(await errorCode(refused)).toBe('EMAIL_NOT_VERIFIED')
      expect(cookieOf(refused)).not.toContain('session_token')

      // Opening the link verifies the address and signs the user in (`autoSignInAfterVerification`).
      const verified = await open(auth, link.url)
      expect(verified.status).toBe(302)
      expect(cookieOf(verified)).toContain('better-auth.session_token=')
      const [row] = await db.select().from(users).where(eq(users.email, ada.email))
      expect(row?.emailVerified).toBe(true)

      const accepted = await signIn(auth, ada)
      expect(accepted.status).toBe(200)
      expect(cookieOf(accepted)).toContain('better-auth.session_token=')
    },
    SLOW,
  )

  test(
    'a tampered link verifies nothing',
    async () => {
      const ada = account()
      await call(auth, '/sign-up/email', { body: ada })
      const { url, token } = mail.lastLink('verification', ada.email)

      const res = await open(auth, url.replace(token, `${token.slice(0, -2)}xx`))
      expect(cookieOf(res)).not.toContain('session_token')
      const [row] = await db.select().from(users).where(eq(users.email, ada.email))
      expect(row?.emailVerified).toBe(false)
      expect((await signIn(auth, ada)).status).toBe(403)
    },
    SLOW,
  )
})

describe('with sendResetPassword', () => {
  test(
    'the request hands a token to the sender; the new password signs in, the old one fails, the token works once',
    async () => {
      const ada = account()
      const oldSession = await signUpVerified(ada)

      const requested = await call(auth, '/request-password-reset', { body: { email: ada.email } })
      expect(requested.status).toBe(200)
      const { url, token } = mail.lastLink('reset', ada.email)
      expect(token).not.toBe('')
      expect(url).toStartWith(`${BASE_URL}/api/auth/reset-password/${token}`)

      const newPassword = 'a brand new passphrase'
      const reset = await call(auth, '/reset-password', { body: { token, newPassword } })
      expect(reset.status).toBe(200)

      expect((await signIn(auth, ada)).status).toBe(401)
      expect((await signIn(auth, { ...ada, password: newPassword })).status).toBe(200)
      // The reset revokes the sessions opened with the old password (`revokeSessionsOnPasswordReset`).
      expect(await auth.api.getSession({ headers: new Headers({ cookie: oldSession }) })).toBeNull()

      const reused = await call(auth, '/reset-password', { body: { token, newPassword: 'yet another passphrase' } })
      expect(reused.status).toBe(400)
      expect(await errorCode(reused)).toBe('INVALID_TOKEN')
      expect((await signIn(auth, { ...ada, password: newPassword })).status).toBe(200)
    },
    SLOW,
  )

  test(
    'of two links, only the newer works: the earlier is refused with INVALID_TOKEN and changes nothing',
    async () => {
      const ada = account()
      await signUpVerified(ada)
      await call(auth, '/request-password-reset', { body: { email: ada.email } })
      const earlier = mail.lastLink('reset', ada.email).token
      await call(auth, '/request-password-reset', { body: { email: ada.email } })
      const newer = mail.lastLink('reset', ada.email).token
      expect(newer).not.toBe(earlier)

      const refused = await call(auth, '/reset-password', {
        body: { token: earlier, newPassword: 'from the old link' },
      })
      expect(refused.status).toBe(400)
      expect(await errorCode(refused)).toBe('INVALID_TOKEN')
      expect((await signIn(auth, ada)).status).toBe(200)

      const accepted = await call(auth, '/reset-password', { body: { token: newer, newPassword: 'from the new link' } })
      expect(accepted.status).toBe(200)
      expect((await signIn(auth, { ...ada, password: 'from the new link' })).status).toBe(200)
    },
    SLOW,
  )

  test(
    'a new link for one user leaves the link of another user working',
    async () => {
      const ada = account()
      const bia = account()
      await signUpVerified(ada)
      await signUpVerified(bia)
      await call(auth, '/request-password-reset', { body: { email: ada.email } })
      await call(auth, '/request-password-reset', { body: { email: bia.email } })

      const res = await call(auth, '/reset-password', {
        body: { token: mail.lastLink('reset', ada.email).token, newPassword: 'ada new passphrase' },
      })
      expect(res.status).toBe(200)
    },
    SLOW,
  )

  test(
    'the reset ends every earlier session of the user and opens none',
    async () => {
      const ada = account()
      const first = await signUpVerified(ada)
      const second = cookieOf(await signIn(auth, ada))
      await call(auth, '/request-password-reset', { body: { email: ada.email } })

      const reset = await call(auth, '/reset-password', {
        body: { token: mail.lastLink('reset', ada.email).token, newPassword: 'a brand new passphrase' },
      })
      expect(reset.status).toBe(200)
      expect(cookieOf(reset)).not.toContain('session_token')
      for (const cookie of [first, second]) {
        expect(await auth.api.getSession({ headers: new Headers({ cookie }) })).toBeNull()
      }
    },
    SLOW,
  )

  test(
    'a request for the email with spaces and capitals reaches the account',
    async () => {
      const ada = account()
      await signUpVerified(ada)

      const res = await call(auth, '/request-password-reset', { body: { email: ` ${ada.email.toUpperCase()} ` } })
      expect(res.status).toBe(200)
      expect(mail.outbox.reset.map(({ email }) => email)).toEqual([ada.email])
    },
    SLOW,
  )

  test('an unknown email gets the same answer and sends nothing', async () => {
    const res = await call(auth, '/request-password-reset', { body: { email: 'nobody@example.com' } })
    expect(res.status).toBe(200)
    expect(mail.outbox.reset).toEqual([])
  })
})

describe('with sendInvitationEmail', () => {
  test(
    'creating an invitation hands it to the sender; only a verified recipient accepts it, with the invited role',
    async () => {
      const owner = account()
      const recipient = account()
      const ownerCookie = await signUpVerified(owner)

      const created = await call(auth, '/organization/create', {
        body: { name: `Org ${serial}`, slug: `org-${serial}` },
        cookie: ownerCookie,
      })
      expect(created.status).toBe(200)
      const organizationId = String(((await created.json()) as { id: string | number }).id)

      const invited = await call(auth, '/organization/invite-member', {
        body: { email: recipient.email, role: 'admin', organizationId },
        cookie: ownerCookie,
      })
      expect(invited.status).toBe(200)
      const invitationId = String(((await invited.json()) as { id: string | number }).id)
      expect(mail.outbox.invitation).toHaveLength(1)
      expect(mail.outbox.invitation[0]).toMatchObject({ email: recipient.email, role: 'admin' })
      expect(String(mail.outbox.invitation[0]?.id)).toBe(invitationId)
      expect(String(mail.outbox.invitation[0]?.organization.id)).toBe(organizationId)

      // With a verification sender, an unverified email never gets a session: the sign-up opens none, the sign-in
      // refuses it.
      const signUp = await call(auth, '/sign-up/email', { body: recipient })
      expect(cookieOf(signUp)).not.toContain('session_token')
      expect((await signIn(auth, recipient)).status).toBe(403)

      // An unverified session still exists for an account that signed in before the app injected a verification
      // sender (here: the same database, through an instance without senders). It can neither list nor accept.
      const legacyCookie = cookieOf(await signIn(createAuth(db, base), recipient))
      expect(legacyCookie).toContain('better-auth.session_token=')
      const listed = await call(auth, '/organization/list-user-invitations', { cookie: legacyCookie })
      expect(listed.status).toBe(403)
      const refused = await call(auth, '/organization/accept-invitation', {
        body: { invitationId },
        cookie: legacyCookie,
      })
      expect(refused.status).toBe(403)
      expect(await db.$count(members, eq(members.organizationId, Number(organizationId)))).toBe(1)

      // Once verified, the recipient lists the invitation, accepts it and becomes a member with the invited role.
      const verified = await open(auth, mail.lastLink('verification', recipient.email).url)
      const recipientCookie = cookieOf(verified)
      expect(recipientCookie).toContain('better-auth.session_token=')
      const list = await call(auth, '/organization/list-user-invitations', { cookie: recipientCookie })
      expect(list.status).toBe(200)
      expect(((await list.json()) as { id: string | number }[]).map(({ id }) => String(id))).toEqual([invitationId])

      const accepted = await call(auth, '/organization/accept-invitation', {
        body: { invitationId },
        cookie: recipientCookie,
      })
      expect(accepted.status).toBe(200)
      const [recipientRow] = await db.select().from(users).where(eq(users.email, recipient.email))
      const [member] = await db
        .select()
        .from(members)
        .where(and(eq(members.organizationId, Number(organizationId)), eq(members.userId, recipientRow?.id ?? 0)))
      expect(member?.role).toBe('admin')
    },
    SLOW,
  )

  test(
    'organization.sendInvitationEmail wins over the top-level one',
    async () => {
      const own: Invitation[] = []
      auth = createAuth(db, {
        ...base,
        ...mail.senders,
        organization: { sendInvitationEmail: async (invitation) => void own.push(invitation) },
      })
      const owner = account()
      const ownerCookie = await signUpVerified(owner)
      const created = await call(auth, '/organization/create', {
        body: { name: `Org ${serial}`, slug: `org-${serial}` },
        cookie: ownerCookie,
      })
      const organizationId = String(((await created.json()) as { id: string | number }).id)
      const invited = await call(auth, '/organization/invite-member', {
        body: { email: 'someone@example.com', role: 'member', organizationId },
        cookie: ownerCookie,
      })
      expect(invited.status).toBe(200)
      expect(own).toHaveLength(1)
      expect(mail.outbox.invitation).toEqual([])
    },
    SLOW,
  )
})

describe('without senders', () => {
  test(
    'sign-up signs in at once, unverified, and a password reset is refused',
    async () => {
      const plain = createAuth(db, base)
      const ada = account()

      const signUp = await call(plain, '/sign-up/email', { body: ada })
      expect(signUp.status).toBe(200)
      expect(cookieOf(signUp)).toContain('better-auth.session_token=')
      expect((await signIn(plain, ada)).status).toBe(200)
      const [row] = await db.select().from(users).where(eq(users.email, ada.email))
      expect(row?.emailVerified).toBe(false)

      const reset = await call(plain, '/request-password-reset', { body: { email: ada.email } })
      expect(reset.status).toBe(400)
      expect(await errorCode(reset)).toBe('RESET_PASSWORD_DISABLED')
    },
    SLOW,
  )

  test(
    'an invitation is created, but its recipient can neither list nor accept it: invitations stay unusable',
    async () => {
      const plain = createAuth(db, base)
      const owner = account()
      const recipient = account()
      const ownerCookie = cookieOf(await call(plain, '/sign-up/email', { body: owner }))
      const created = await call(plain, '/organization/create', {
        body: { name: `Org ${serial}`, slug: `org-${serial}` },
        cookie: ownerCookie,
      })
      const organizationId = String(((await created.json()) as { id: string | number }).id)
      const invited = await call(plain, '/organization/invite-member', {
        body: { email: recipient.email, role: 'member', organizationId },
        cookie: ownerCookie,
      })
      expect(invited.status).toBe(200)
      const invitationId = String(((await invited.json()) as { id: string | number }).id)

      const recipientCookie = cookieOf(await call(plain, '/sign-up/email', { body: recipient }))
      expect((await call(plain, '/organization/list-user-invitations', { cookie: recipientCookie })).status).toBe(403)
      const accept = await call(plain, '/organization/accept-invitation', {
        body: { invitationId },
        cookie: recipientCookie,
      })
      expect(accept.status).toBe(403)
      // And nobody can verify the address: there is no sender to hand the link to.
      const send = await call(plain, '/send-verification-email', { body: { email: recipient.email } })
      expect(send.status).toBe(400)
    },
    SLOW,
  )
})

// A reset link lasts 30 minutes (createAuth); a verification link one hour and an invitation 48 hours, Better Auth
// 1.7.14's defaults, which createAuth does not override. Every check reads `new Date()` or `Date.now()`, so `setSystemTime` moves them.
describe('link and invitation lifetimes', () => {
  const HOUR = 60 * 60 * 1000
  const MINUTE = 60 * 1000
  const SECOND = 1000
  const start = new Date(Math.floor(Date.now() / SECOND) * SECOND)
  const at = (offset: number) => setSystemTime(new Date(start.getTime() + offset))

  beforeEach(() => at(0))
  afterEach(() => setSystemTime())

  test(
    'a reset link works one second before its 30 minutes end, and is refused one second after',
    async () => {
      const early = account()
      const late = account()
      await signUpVerified(early)
      await signUpVerified(late)
      await call(auth, '/request-password-reset', { body: { email: early.email } })
      await call(auth, '/request-password-reset', { body: { email: late.email } })
      const newPassword = 'a brand new passphrase'

      at(30 * MINUTE - SECOND)
      const inTime = await call(auth, '/reset-password', {
        body: { token: mail.lastLink('reset', early.email).token, newPassword },
      })
      expect(inTime.status).toBe(200)

      at(30 * MINUTE + SECOND)
      const expired = await call(auth, '/reset-password', {
        body: { token: mail.lastLink('reset', late.email).token, newPassword },
      })
      expect(expired.status).toBe(400)
      expect(await errorCode(expired)).toBe('INVALID_TOKEN')
      expect((await signIn(auth, late)).status).toBe(200)
      expect((await signIn(auth, { ...late, password: newPassword })).status).toBe(401)
    },
    SLOW,
  )

  test(
    'a verification link works one second before its hour ends, and verifies nothing one second after',
    async () => {
      const early = account()
      const late = account()
      await call(auth, '/sign-up/email', { body: early })
      await call(auth, '/sign-up/email', { body: late })

      at(HOUR - SECOND)
      expect(cookieOf(await open(auth, mail.lastLink('verification', early.email).url))).toContain(
        'better-auth.session_token=',
      )
      expect((await signIn(auth, early)).status).toBe(200)

      at(HOUR + SECOND)
      const expired = await open(auth, mail.lastLink('verification', late.email).url)
      expect(cookieOf(expired)).not.toContain('session_token')
      const [row] = await db.select().from(users).where(eq(users.email, late.email))
      expect(row?.emailVerified).toBe(false)
      expect((await signIn(auth, late)).status).toBe(403)
    },
    SLOW,
  )

  test(
    'an invitation is accepted one second before its 48 hours end, and refused one second after',
    async () => {
      const owner = account()
      const early = account()
      const late = account()
      const ownerCookie = await signUpVerified(owner)
      const earlyCookie = await signUpVerified(early)
      const lateCookie = await signUpVerified(late)
      const created = await call(auth, '/organization/create', {
        body: { name: `Org ${serial}`, slug: `org-${serial}` },
        cookie: ownerCookie,
      })
      const organizationId = String(((await created.json()) as { id: string | number }).id)
      const invite = async (email: string) => {
        const res = await call(auth, '/organization/invite-member', {
          body: { email, role: 'member', organizationId },
          cookie: ownerCookie,
        })
        expect(res.status).toBe(200)
        return String(((await res.json()) as { id: string | number }).id)
      }
      const earlyInvitation = await invite(early.email)
      const lateInvitation = await invite(late.email)

      at(48 * HOUR - SECOND)
      const inTime = await call(auth, '/organization/accept-invitation', {
        body: { invitationId: earlyInvitation },
        cookie: earlyCookie,
      })
      expect(inTime.status).toBe(200)

      at(48 * HOUR + SECOND)
      const expired = await call(auth, '/organization/accept-invitation', {
        body: { invitationId: lateInvitation },
        cookie: lateCookie,
      })
      expect(expired.status).toBe(400)
      expect(await errorCode(expired)).toBe('INVITATION_NOT_FOUND')
      expect(await db.$count(members, eq(members.organizationId, Number(organizationId)))).toBe(2)
    },
    SLOW,
  )
})
