import type { APIRequestContext } from '@playwright/test'
import { type Account, test as base, expect, newAccount } from '../fixtures'

type AuthFixtures = {
  /** A new account, not signed up yet: the test or its `beforeEach` signs it up. Removed after the test. */
  account: Account
  /** A second new account, not signed up yet, for a journey between two people. Removed after the test. */
  recipient: Account
  /**
   * A request context on the api with no cookie. Its `storageState` is empty on purpose: under the test runner,
   * `playwright.request.newContext()` inherits the project's `use` options, so without it the context would carry
   * the saved session of the `chromium` project.
   */
  anonymousApi: APIRequestContext
}

export const test = base.extend<AuthFixtures>({
  account: async ({ cleanupUser }, use) => {
    const account = newAccount()
    await use(account)
    await cleanupUser(account.email)
  },
  recipient: async ({ cleanupUser }, use) => {
    const recipient = newAccount()
    await use(recipient)
    await cleanupUser(recipient.email)
  },
  anonymousApi: async ({ playwright, env }, use) => {
    const api = await playwright.request.newContext({
      baseURL: env.apiUrl,
      storageState: { cookies: [], origins: [] },
    })
    await use(api)
    await api.dispose()
  },
})

export { expect }
