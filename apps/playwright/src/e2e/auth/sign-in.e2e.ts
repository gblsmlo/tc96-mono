import {
  type Account,
  adminAccountMenu,
  adminTasksPage,
  expect,
  hydrated,
  landedOn,
  newAccount,
  recordNavigations,
  test,
} from '../../fixtures'

// Journey 2 (#80): sign-in on the web, with valid and with invalid credentials.
test.use({ storageState: { cookies: [], origins: [] } })

let account: Account

test.beforeEach(async ({ request, signUpThroughApi, createOrganization }) => {
  account = newAccount()
  // The test's own `request`, not the page's: the browser starts without a session.
  await signUpThroughApi(account)
  // AUTHZ-01: a user with no organization gets the admin's "Sem permissão" page. The account owns one, which the
  // sign-in below activates, so the admin lists the users.
  await createOrganization(request)
})

test.afterEach(async ({ cleanupUser }) => {
  await cleanupUser(account.email)
})

test('valid credentials land on the admin', { tag: '@auth' }, async ({ page, env }) => {
  await page.goto('/sign-in')
  await hydrated(page)
  await page.getByRole('textbox', { name: 'E-mail' }).fill(account.email)
  await page.getByLabel('Senha', { exact: true }).fill(account.password)
  await page.getByRole('button', { name: 'Entrar' }).click()

  await landedOn(page).toMatch(adminTasksPage(env))
  await expect(page.getByRole('heading', { level: 1, name: 'Tasks' })).toBeVisible()
  await expect(adminAccountMenu(page, account.name)).toBeVisible()
})

test(
  'a wrong password shows the failure alert and stays on /sign-in, with no session',
  { tag: '@auth' },
  async ({ page, env }) => {
    const wrongPassword = `${account.password}-wrong`
    await page.goto('/sign-in')
    await hydrated(page)
    await page.getByRole('textbox', { name: 'E-mail' }).fill(account.email)
    await page.getByLabel('Senha', { exact: true }).fill(wrongPassword)
    await page.getByRole('button', { name: 'Entrar' }).click()

    const failure = page.getByRole('alert')
    await expect(failure).toBeVisible()
    await expect(failure).toContainText('E-mail ou senha incorretos.')
    await expect(page).toHaveURL(`${env.webUrl}/sign-in`)
    // The family keeps what was typed (the form does not reset on failure), so the visitor can correct it.
    await expect(page.getByLabel('Senha', { exact: true })).toHaveValue(wrongPassword)
    await expect(page.getByRole('button', { name: 'Entrar' })).toBeEnabled()

    const me = await page.request.get(`${env.apiUrl}/me`)
    expect(me.status()).toBe(401)
  },
)

// #93: only `useRedirectSignedIn` leaves, once the session store sees the new session; the page itself never
// navigates on success, so the admin serves its home once and the return-to cookie is read once.
test('a successful sign-in navigates to the admin once', { tag: '@auth' }, async ({ page, env }) => {
  await page.goto('/sign-in')
  await hydrated(page)
  await page.getByRole('textbox', { name: 'E-mail' }).fill(account.email)
  await page.getByLabel('Senha', { exact: true }).fill(account.password)
  const navigations = recordNavigations(page)
  await page.getByRole('button', { name: 'Entrar' }).click()

  await landedOn(page).toMatch(adminTasksPage(env))
  await expect(page.getByRole('heading', { level: 1, name: 'Tasks' })).toBeVisible()
  expect(navigations.failed).toEqual([])
  expect(navigations.requested.filter((url) => url === `${env.adminUrl}/`)).toHaveLength(1)
})
