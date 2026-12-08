import { type Account, test as base, expect, newAccount } from '../fixtures'

type UsersFixtures = {
  /**
   * A new account signed in on the page's browser context (the sign-up goes through `page.request`), owner of a new
   * organization of which it is the only member, the session's active one. Removed after the test, with the
   * organization.
   */
  orgOwner: Account
  /** A new account signed in on the page's browser context, member of no organization: the users routes answer it 403. */
  outsider: Account
}

export const test = base.extend<UsersFixtures>({
  orgOwner: async ({ page, signUpThroughApi, createOrganization, cleanupUser }, use) => {
    const account = newAccount()
    await signUpThroughApi(account, page.request)
    await createOrganization(page.request)
    await use(account)
    await cleanupUser(account.email)
  },
  outsider: async ({ page, signUpThroughApi, cleanupUser }, use) => {
    const account = newAccount()
    await signUpThroughApi(account, page.request)
    await use(account)
    await cleanupUser(account.email)
  },
})

export { expect }
