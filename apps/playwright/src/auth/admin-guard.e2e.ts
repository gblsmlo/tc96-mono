import type { Page } from '@playwright/test'
import {
  type Account,
  adminAccountMenu,
  adminTasksPage,
  documentUrl,
  expect,
  hydrated,
  landedOn,
  newAccount,
  recordNavigations,
  test,
  webSignInPage,
} from '../fixtures'

// Journey 4 (#80): an admin route without a session goes to the web's sign-in, and the admin comes back to it through
// its own return-to cookie, never through the URL; a `?redirect=` someone writes on the sign-in is ignored.
test.use({ storageState: { cookies: [], origins: [] } })

let account: Account

test.beforeEach(async ({ request, signUpThroughApi, createOrganization }) => {
  account = newAccount()
  await signUpThroughApi(account)
  // AUTHZ-01: the account owns an organization, which the sign-in activates, so the admin lists the tasks.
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
    // Under the settings sections (`/users`) the sidebar has no account menu: the page asked is a main section.
    const asked = `${env.adminUrl}/tasks?limit=5&offset=0`
    await page.goto(asked)

    // The sign-in URL carries nothing of the page asked: the admin keeps it in an HttpOnly cookie of its own.
    await landedOn(page).toMatch(webSignInPage(env))
    expect(new URL(await documentUrl(page)).search).toBe('')
    const kept = (await page.context().cookies(env.adminUrl)).find((cookie) => cookie.name === env.returnToCookie)
    expect(kept).toMatchObject({ httpOnly: true, sameSite: 'Lax' })
    await expect(page.getByRole('heading', { level: 1, name: 'Entrar' })).toBeVisible()
    await hydrated(page)
    await expect(page.getByRole('link', { name: 'Criar conta' })).toHaveAttribute('href', '/sign-up')

    await signInOnTheWeb(page, account)
    await landedOn(page).toBe(asked)
    await expect(page.getByRole('heading', { level: 1, name: 'Tasks' })).toBeVisible()
    await expect(adminAccountMenu(page, account.name)).toBeVisible()
    // Read once: the admin's home dropped the cookie on the way.
    const left = (await page.context().cookies(env.adminUrl)).find((cookie) => cookie.name === env.returnToCookie)
    expect(left).toBeUndefined()
  },
)

for (const redirect of ['//evil.example', 'https://evil.example']) {
  test(`?redirect=${redirect} is ignored and lands on the admin's home`, { tag: '@auth' }, async ({ page, env }) => {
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
    await expect(page.getByRole('link', { name: 'Criar conta' })).toHaveAttribute('href', '/sign-up')
    await signInOnTheWeb(page, account)

    // The admin's home (`/`) sends a signed-in visitor to its tasks list.
    await landedOn(page).toMatch(adminTasksPage(env))
    await expect(page.getByRole('heading', { level: 1, name: 'Tasks' })).toBeVisible()
    expect(navigations.requested.filter(isForeign), 'a navigation targeted another origin').toEqual([])
  })
}
