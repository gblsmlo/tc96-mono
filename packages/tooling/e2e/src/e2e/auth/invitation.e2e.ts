import { type Account, expect, newAccount, test } from '../../fixtures'

// Journey 7 (#80): an organization invites an email; the recipient can neither list nor accept it before verifying
// the address (403), and after verifying accepts and becomes a member with the invited role. It waits for #71: today
// no sender is injected, so nobody can verify an email and no invitation can be accepted. Once #71 lands, drop the
// `fixme`, read the verification link from the dev sender's log (how #71 exposes it to the runner decides the
// helper), and keep the steps below.
let owner: Account
let recipient: Account

test.beforeEach(() => {
  owner = newAccount()
  recipient = newAccount()
})

test.afterEach(async ({ cleanupUser }) => {
  // The organization goes with its owner's membership; a leftover organization row is harmless (the database is
  // recreated on every run), but #71 may add a fixture for it.
  await cleanupUser(owner.email)
  await cleanupUser(recipient.email)
})

test.fixme(
  'an invited email accepts only after verifying it, and becomes a member with the role (waits for #71)',
  {
    tag: '@auth',
  },
  async ({ playwright, env, signUpThroughApi }) => {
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
      const slug = `e2e-${crypto.randomUUID().slice(0, 8)}`
      const created = await ownerApi.post('/api/auth/organization/create', { data: { name: `Org ${slug}`, slug } })
      expect(created.status()).toBe(200)
      const { id: organizationId } = (await created.json()) as { id: string }

      const invited = await ownerApi.post('/api/auth/organization/invite-member', {
        data: { email: recipient.email, role: 'admin', organizationId },
      })
      expect(invited.status()).toBe(200)
      const { id: invitationId } = (await invited.json()) as { id: string }

      // Not verified yet: the recipient can neither list nor accept the invitation.
      await signUpThroughApi(recipient, recipientApi)
      expect((await recipientApi.get('/api/auth/organization/list-user-invitations')).status()).toBe(403)
      expect(
        (await recipientApi.post('/api/auth/organization/accept-invitation', { data: { invitationId } })).status(),
      ).toBe(403)

      // TODO(#71): open the verification link the dev sender logged for `recipient.email`, through `recipientApi`.

      const accepted = await recipientApi.post('/api/auth/organization/accept-invitation', { data: { invitationId } })
      expect(accepted.status()).toBe(200)
      const member = await recipientApi.get('/api/auth/organization/get-active-member', {
        params: { organizationId },
      })
      expect(await member.json()).toMatchObject({ role: 'admin' })
    } finally {
      await ownerApi.dispose()
      await recipientApi.dispose()
    }
  },
)
