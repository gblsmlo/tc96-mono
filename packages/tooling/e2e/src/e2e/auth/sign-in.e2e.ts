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
  await page.getByRole('textbox', { name: 'Email' }).fill(account.email)
  await page.getByLabel('Senha', { exact: true }).fill(account.password)
  await page.getByRole('button', { name: 'Entrar' }).click()

  await landedOn(page).toMatch(adminUsersPage(env))
  await expect(page.getByRole('heading', { level: 1, name: 'Usuários' })).toBeVisible()
  await expect(page.getByRole('banner')).toContainText(account.name)
})

test(
  'a wrong password shows the failure toast and stays on /sign-in, with no session',
  { tag: '@auth' },
  async ({ page, env }) => {
    const wrongPassword = `${account.password}-wrong`
    await page.goto('/sign-in')
    await hydrated(page)
    await page.getByRole('textbox', { name: 'Email' }).fill(account.email)
    await page.getByLabel('Senha', { exact: true }).fill(wrongPassword)
    await page.getByRole('button', { name: 'Entrar' }).click()

    const toast = page.getByRole('dialog', { name: 'Falha ao entrar' })
    await expect(toast).toBeVisible()
    await expect(toast).toContainText('E-mail ou senha incorretos.')
    await expect(page).toHaveURL(`${env.webUrl}/sign-in`)
    // The family keeps what was typed (the form does not reset on failure), so the visitor can correct it.
    await expect(page.getByLabel('Senha', { exact: true })).toHaveValue(wrongPassword)
    await expect(page.getByRole('button', { name: 'Entrar' })).toBeEnabled()

    const me = await page.request.get(`${env.apiUrl}/me`)
    expect(me.status()).toBe(401)
  },
)

// A defect this journey exposed: on success the page navigates twice, `onSuccess`'s `redirectTo(target)` and
// `useRedirectSignedIn`'s once the session store sees the new session, and the second aborts the first
// (`net::ERR_ABORTED`). The visitor still lands on the admin, so the journey above passes (`landedOn`, not
// `waitForURL`, which fails on the aborted navigation), but the admin serves the page twice and the api reads the
// session twice. Drop the `fixme` when the web navigates once.
test.fixme(
  'a successful sign-in navigates to the admin once (bug #93: double navigation after sign-in)',
  { tag: '@auth' },
  async ({ page, env }) => {
    await page.goto('/sign-in')
    await hydrated(page)
    await page.getByRole('textbox', { name: 'Email' }).fill(account.email)
    await page.getByLabel('Senha', { exact: true }).fill(account.password)
    const navigations = recordNavigations(page)
    await page.getByRole('button', { name: 'Entrar' }).click()

    await landedOn(page).toMatch(adminUsersPage(env))
    await expect(page.getByRole('heading', { level: 1, name: 'Usuários' })).toBeVisible()
    expect(navigations.failed).toEqual([])
    expect(navigations.requested.filter((url) => url === `${env.adminUrl}/`)).toHaveLength(1)
  },
)
