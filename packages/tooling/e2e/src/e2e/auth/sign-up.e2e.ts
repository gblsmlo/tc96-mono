import {
  type Account,
  adminUsersPage,
  expect,
  hydrated,
  landedOn,
  newAccount,
  reactHydrated,
  recordNavigations,
  test,
} from '../../fixtures'

// Journey 1 (#80): a visitor creates an account on the web and lands on the admin. A new account belongs to no
// organization (AUTHZ-01), so the admin shows its "Sem permissão" page first; once the account owns an organization,
// "Verificar de novo" brings the list, with the user in it.
test.use({ storageState: { cookies: [], origins: [] } })

let account: Account

test.beforeEach(() => {
  account = newAccount()
})

test.afterEach(async ({ cleanupUser }) => {
  await cleanupUser(account.email)
})

test(
  'a new email creates the account, lands on the admin without permission, and sees the users once it owns an organization',
  { tag: '@auth' },
  async ({ page, env, findUser, createOrganization }) => {
    await page.goto('/sign-up')
    await hydrated(page)
    await page.getByRole('textbox', { name: 'Nome' }).fill(account.name)
    await page.getByRole('textbox', { name: 'Email' }).fill(account.email)
    await page.getByLabel('Senha', { exact: true }).fill(account.password)
    await page.getByRole('button', { name: 'Criar conta' }).click()

    // The admin's home sends a signed-in visitor to its users list, which answers 403 no-organization.
    await landedOn(page).toMatch(adminUsersPage(env))
    await expect(page.getByRole('heading', { level: 1, name: 'Sem permissão' })).toBeVisible()
    await expect(page.getByText('Sua conta ainda não faz parte de nenhuma organização.')).toBeVisible()
    await expect(page.getByRole('banner')).toContainText(account.name)

    // The account creates an organization through the api, with the browser's own session (`page.request`): it owns
    // it, and it is the session's active one. Checking again reloads the list.
    await createOrganization(page.request)
    const checkAgain = page.getByRole('button', { name: 'Verificar de novo' })
    await reactHydrated(checkAgain)
    await checkAgain.click()
    await expect(page.getByRole('heading', { level: 1, name: 'Usuários' })).toBeVisible()
    await expect(page.getByRole('listitem').filter({ hasText: account.email })).toBeVisible()
    await expect(page.getByRole('link', { name: account.name })).toBeVisible()

    // The account landed in the e2e database, through the api the web called.
    expect(await findUser(account.email)).toEqual(expect.objectContaining({ email: account.email }))
  },
)

// The same defect as the `fixme` of sign-in.e2e.ts: the sign-up's `onSuccess` and `useRedirectSignedIn` both navigate,
// and the second aborts the first. Drop the `fixme` when the web navigates once.
test.fixme(
  'a successful sign-up navigates to the admin once (bug #93: double navigation after sign-in)',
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
    // A new account has no organization yet (AUTHZ-01): the admin's users page is its "Sem permissão" state.
    await expect(page.getByRole('heading', { level: 1, name: 'Sem permissão' })).toBeVisible()
    expect(navigations.failed).toEqual([])
    expect(navigations.requested.filter((url) => url === `${env.adminUrl}/`)).toHaveLength(1)
  },
)
