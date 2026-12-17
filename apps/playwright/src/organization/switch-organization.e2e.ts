import { type Account, expect, newAccount, reactHydrated, test } from '../fixtures'

// A member of two organizations switches the active one in the sidebar's switcher, and the tasks list follows: the
// switch writes the session's active organization, and the router and the query cache read again from it.
test.use({ storageState: { cookies: [], origins: [] } })

let account: Account

test.beforeEach(() => {
  account = newAccount()
})

test.afterEach(async ({ cleanupUser }) => {
  await cleanupUser(account.email)
})

test(
  'switching the active organization in the sidebar shows the tasks of the one picked',
  { tag: '@organization' },
  async ({ page, env, signUpThroughApi, createOrganization }) => {
    const tag = crypto.randomUUID().slice(0, 8)
    await signUpThroughApi(account, page.request)
    const createTask = async (title: string) => {
      const created = await page.request.post(`${env.apiUrl}/tasks`, { data: { title } })
      expect(created.status(), await created.text()).toBe(201)
    }
    // Each new organization becomes the session's active one, so each task lands in the organization just created.
    const first = await createOrganization(page.request)
    await createTask(`Task da primeira ${tag}`)
    const second = await createOrganization(page.request)
    await createTask(`Task da segunda ${tag}`)
    const firstTask = page.getByRole('button', { name: `Abrir a task: Task da primeira ${tag}` })
    const secondTask = page.getByRole('button', { name: `Abrir a task: Task da segunda ${tag}` })

    await page.goto(`${env.adminUrl}/tasks`)
    await expect(secondTask).toBeVisible()
    await expect(firstTask).toHaveCount(0)

    const switcher = page.getByRole('button', { name: second.slug })
    await reactHydrated(switcher)
    await switcher.click()
    await page.getByRole('menuitemradio', { name: first.slug }).click()

    await expect(firstTask).toBeVisible()
    await expect(secondTask).toHaveCount(0)
    await expect(page.getByRole('button', { name: first.slug })).toBeVisible()
    // The switch is the session's, not the page's: a reload keeps it.
    await page.reload()
    await expect(firstTask).toBeVisible()
  },
)
