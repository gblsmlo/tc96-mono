import type { Page } from '@playwright/test'
import {
  type Account,
  adminUsersPage,
  documentUrl,
  expect,
  hydrated,
  landedOn,
  newAccount,
  recordNavigations,
  test,
  webSignInPage,
} from '../../fixtures'

// Journey 4 (#80): an admin route without a session goes to the web's sign-in, which comes back to it; a
// `?redirect=` to another origin comes back to the admin's home instead.
test.use({ storageState: { cookies: [], origins: [] } })

let account: Account

test.beforeEach(async ({ request, signUpThroughApi, createOrganization }) => {
  account = newAccount()
  await signUpThroughApi(account)
  // AUTHZ-01: the account owns an organization, which the sign-in activates, so the admin lists the users.
  await createOrganization(request)
})

test.afterEach(async ({ cleanupUser }) => {
  await cleanupUser(account.email)
})

const signInOnTheWeb = async (page: Page, { email, password }: Account) => {
  await hydrated(page)
  await page.getByRole('textbox', { name: 'E-mail' }).fill(email)
  await page.getByLabel('Senha', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Entrar' }).click()
}

test(
  'an admin route without a session goes to sign-in and comes back to it',
  { tag: '@auth' },
  async ({ page, env }) => {
    const asked = `${env.adminUrl}/users?limit=5&offset=0`
    await page.goto(asked)

    // The admin's guard builds `?redirect=` from ADMIN_URL and the path asked, query included.
    await landedOn(page).toMatch(webSignInPage(env))
    expect(new URL(await documentUrl(page)).searchParams.get('redirect')).toBe(asked)
    await expect(page.getByRole('heading', { level: 1, name: 'Entrar' })).toBeVisible()
    // Once hydrated, the link to the other auth page carries the same redirect: only the page's effect writes that
    // `href` (the server renders `/sign-up`), so this assertion waits for it.
    await hydrated(page)
    await expect(page.getByRole('link', { name: 'Criar conta' })).toHaveAttribute(
      'href',
      `/sign-up?${new URLSearchParams({ redirect: asked })}`,
    )

    await signInOnTheWeb(page, account)
    await landedOn(page).toBe(asked)
    await expect(page.getByRole('heading', { level: 1, name: 'Usuários' })).toBeVisible()
    await expect(page.getByRole('banner')).toContainText(account.name)
  },
)

for (const redirect of ['//evil.example', 'https://evil.example']) {
  test(`?redirect=${redirect} lands on the admin's home`, { tag: '@auth' }, async ({ page, env }) => {
    // Every navigation request of the main frame, redirect hops and aborted ones included: a navigation to another
    // origin that starts and is then aborted by a second one (as #93's double navigation does) never commits, so
    // `framenavigated` would miss it, but its request is still issued and recorded here. Any such request is also
    // aborted before it leaves the machine, so the test fails on the assertion below instead of on a DNS error.
    const navigations = recordNavigations(page)
    const appOrigins = [env.webUrl, env.apiUrl, env.adminUrl]
    const isForeign = (url: string) => !appOrigins.includes(new URL(url).origin)
    await page
      .context()
      .route('**/*', (route) =>
        route.request().isNavigationRequest() && isForeign(route.request().url()) ? route.abort() : route.fallback(),
      )

    await page.goto(`/sign-in?${new URLSearchParams({ redirect })}`)
    await hydrated(page)
    await expect(page.getByRole('textbox', { name: 'E-mail' })).toBeVisible()
    // A smoke check only: the server-rendered `href` is already `/sign-up`, so this cannot tell a refused value from an
    // effect that has not run yet. The rule (a refused `?redirect=` is not carried) is pinned by
    // apps/web/test/auth-redirect.test.ts; the guarded test above shows the effect carrying an accepted one.
    await expect(page.getByRole('link', { name: 'Criar conta' })).toHaveAttribute('href', '/sign-up')
    await signInOnTheWeb(page, account)

    // The admin's home (`/`) sends a signed-in visitor to its users list.
    await landedOn(page).toMatch(adminUsersPage(env))
    await expect(page.getByRole('heading', { level: 1, name: 'Usuários' })).toBeVisible()
    expect(navigations.requested.filter(isForeign), 'a navigation targeted another origin').toEqual([])
  })
}
