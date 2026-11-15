import {
  type Account,
  adminUsersPage,
  expect,
  hydrated,
  landedOn,
  newAccount,
  recordNavigations,
  test,
} from '../../fixtures'

// Journey 1 (#80): a visitor creates an account on the web and lands on the admin, which lists them.
test.use({ storageState: { cookies: [], origins: [] } })

let account: Account

test.beforeEach(() => {
  account = newAccount()
})

test.afterEach(async ({ cleanupUser }) => {
  await cleanupUser(account.email)
})

test(
  'a new email creates the account and lands on the admin, which shows the user',
  { tag: '@auth' },
  async ({ page, env, findUser }) => {
    await page.goto('/sign-up')
    await hydrated(page)
    await page.getByRole('textbox', { name: 'Nome' }).fill(account.name)
    await page.getByRole('textbox', { name: 'Email' }).fill(account.email)
    await page.getByLabel('Senha', { exact: true }).fill(account.password)
    await page.getByRole('button', { name: 'Criar conta' }).click()

    // The admin's home sends a signed-in visitor to its users list.
    await landedOn(page).toMatch(adminUsersPage(env))
    await expect(page.getByRole('heading', { level: 1, name: 'Usuários' })).toBeVisible()
    await expect(page.getByRole('banner')).toContainText(account.name)
    await expect(page.getByRole('listitem').filter({ hasText: account.email })).toBeVisible()
    await expect(page.getByRole('link', { name: account.name })).toBeVisible()

    // The account landed in the e2e database, through the api the web called.
    expect(await findUser(account.email)).toEqual(expect.objectContaining({ email: account.email }))
  },
)

// The same defect as the `fixme` of sign-in.e2e.ts: the sign-up's `onSuccess` and `useRedirectSignedIn` both navigate,
// and the second aborts the first. Drop the `fixme` when the web navigates once.
test.fixme(
  'a successful sign-up navigates to the admin once (bug #TBD: double navigation after sign-in)',
  { tag: '@auth' },
  async ({ page, env }) => {
    await page.goto('/sign-up')
    await hydrated(page)
    await page.getByRole('textbox', { name: 'Nome' }).fill(account.name)
    await page.getByRole('textbox', { name: 'Email' }).fill(account.email)
    await page.getByLabel('Senha', { exact: true }).fill(account.password)
    const navigations = recordNavigations(page)
    await page.getByRole('button', { name: 'Criar conta' }).click()

    await landedOn(page).toMatch(adminUsersPage(env))
    await expect(page.getByRole('heading', { level: 1, name: 'Usuários' })).toBeVisible()
    expect(navigations.failed).toEqual([])
    expect(navigations.requested.filter((url) => url === `${env.adminUrl}/`)).toHaveLength(1)
  },
)
