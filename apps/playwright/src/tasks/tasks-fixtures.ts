import { type Account, test as base, expect, newAccount } from '../fixtures'

type CreatedTask = { id: number; title: string; completed: boolean }

type TasksFixtures = {
  /**
   * A new account signed in on the page's browser context (the sign-up goes through `page.request`), owner of a new
   * organization with no task, the session's active one. Removed after the test, its organization and the
   * organization's tasks with it (the membership and the tasks cascade).
   */
  orgOwner: Account
  /** A new account signed in on the page's browser context, member of no organization: the tasks routes answer it 403. */
  outsider: Account
  /** Creates a task in the owner's organization through the api, as the owner, and returns what the api stored. */
  createTask: (title: string) => Promise<CreatedTask>
  /** A title no other test writes, so a locator by name finds this test's task only. */
  taskTitle: string
}

export const test = base.extend<TasksFixtures>({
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
  createTask: async ({ page, env, orgOwner: _orgOwner }, use) => {
    await use(async (title) => {
      const created = await page.request.post(`${env.apiUrl}/tasks`, { data: { title } })
      expect(created.status(), await created.text()).toBe(201)
      return (await created.json()) as CreatedTask
    })
  },
  taskTitle: async ({}, use) => use(`Task E2E ${crypto.randomUUID().slice(0, 8)}`),
})

export { expect }
