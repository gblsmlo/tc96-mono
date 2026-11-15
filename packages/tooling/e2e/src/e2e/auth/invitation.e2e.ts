import { roleSchema } from '@tc96/auth-schemas/access'
import { type Account, expect, newAccount, test, waitForMail } from '../../fixtures'

// Journey 7 (#80): an organization invites an email, and the invitation reaches the api's mail sender; the recipient
// cannot sign in before verifying the address, so can neither list nor accept it; after opening the verification link
// (read from the outbox of the api's log mailer, AUTH-03) the recipient accepts and becomes a member with the invited
// role. With `requireEmailVerification` on, an unverified recipient never holds a session through the api, so the
// 403 the organization plugin answers to an unverified session on list and accept is proven in
// packages/auth/config/test/email.test.ts, not here.
// The role the invitation offers, from the access contract (AUTHZ-01): no role is written in a spec.
const invitedRole = roleSchema.enum.admin

let owner: Account
let recipient: Account

test.beforeEach(() => {
  owner = newAccount()
  recipient = newAccount()
})

test.afterEach(async ({ cleanupUser }) => {
  // `cleanupUser` also removes the organizations `createOrganization` made that are left without a member.
  await cleanupUser(owner.email)
  await cleanupUser(recipient.email)
})

test(
  'an invited email accepts only after verifying it, and becomes a member with the role',
  {
    tag: '@auth',
  },
  async ({ playwright, env, signUpThroughApi, verifyEmail, createOrganization }) => {
    // An empty `storageState`: a request context inherits the project's, the saved session's, otherwise.
    const options = {
      baseURL: env.apiUrl,
      extraHTTPHeaders: { origin: env.webUrl },
      storageState: { cookies: [], origins: [] },
    }
    const ownerApi = await playwright.request.newContext(options)
    const recipientApi = await playwright.request.newContext(options)
    try {
      await signUpThroughApi(owner, ownerApi)
      const { id: organizationId } = await createOrganization(ownerApi)

      const invited = await ownerApi.post('/api/auth/organization/invite-member', {
        data: { email: recipient.email, role: invitedRole, organizationId },
      })
      expect(invited.status()).toBe(200)
      const invitationId = String(((await invited.json()) as { id: string | number }).id)
      // The invitation reached the sender, with its id and role.
      expect(await waitForMail('invitation', recipient.email)).toMatchObject({
        invitationId,
        organizationId,
        role: invitedRole,
      })

      // Not verified yet: the sign-up opens no session and the sign-in is refused, so the recipient can neither list
      // nor accept the invitation.
      await signUpThroughApi(recipient, recipientApi, { verify: false })
      const signIn = await recipientApi.post('/api/auth/sign-in/email', {
        data: { email: recipient.email, password: recipient.password },
      })
      expect(signIn.status()).toBe(403)
      expect(await signIn.json()).toMatchObject({ code: 'EMAIL_NOT_VERIFIED' })
      // Without a session, Better Auth answers the list 400 (no session and no `email`), the accept 401.
      expect((await recipientApi.get('/api/auth/organization/list-user-invitations')).status()).toBe(400)
      expect(
        (await recipientApi.post('/api/auth/organization/accept-invitation', { data: { invitationId } })).status(),
      ).toBe(401)

      // The verification link signs the recipient in, verified: the invitation is listed and accepted.
      await verifyEmail(recipient.email, recipientApi)
      const listed = await recipientApi.get('/api/auth/organization/list-user-invitations')
      expect(listed.status()).toBe(200)
      expect(((await listed.json()) as { id: string | number }[]).map(({ id }) => String(id))).toContain(invitationId)

      const accepted = await recipientApi.post('/api/auth/organization/accept-invitation', { data: { invitationId } })
      expect(accepted.status()).toBe(200)
      const member = await recipientApi.get('/api/auth/organization/get-active-member', {
        params: { organizationId },
      })
      expect(await member.json()).toMatchObject({ role: invitedRole })
    } finally {
      await ownerApi.dispose()
      await recipientApi.dispose()
    }
  },
)
