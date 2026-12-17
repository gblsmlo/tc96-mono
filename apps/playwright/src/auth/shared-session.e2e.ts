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
  reactHydrated,
  recordNavigations,
  test,
  webSignInPage,
} from '../fixtures'

// One session for the web and the admin: signed in on the web, the admin opens without asking again, whatever the
// role; "Sair" in either app ends the session of both; a page kept for after the sign-in never leaves the admin.
test.use({ storageState: { cookies: [], origins: [] } })

let account: Account

test.afterEach(async ({ cleanupUser }) => {
  await cleanupUser(account.email)
})

const signInOnTheWeb = async (page: Page, { email, password }: Account) => {
  await page.goto('/sign-in')
  await hydrated(page)
  await page.getByRole('textbox', { name: 'E-mail' }).fill(email)
  await page.getByLabel('Senha', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Entrar' }).click()
}

test(
  'signed in on the web, an admin page opens with no sign-in, for a user with no role or organization',
  { tag: '@auth' },
  async ({ page, env, signUpThroughApi }) => {
    account = newAccount()
    // The test's own `request`: the browser holds no session until it signs in on the web.
    await signUpThroughApi(account)

    await signInOnTheWeb(page, account)
    // No organization, so no role: the admin opens on its onboarding screen instead of sending back to sign-in.
    await landedOn(page).toBe(`${env.adminUrl}/onboarding`)
    await expect(page.getByRole('heading', { level: 1, name: 'Crie a sua organização' })).toBeVisible()

    await page.goto(`${env.adminUrl}/users`)
    await landedOn(page).toBe(`${env.adminUrl}/onboarding`)
    await expect(adminAccountMenu(page, account.name)).toBeVisible()
    await expect(page.getByRole('button', { name: 'Entrar' })).toHaveCount(0)
  },
)

test(
  '"Sair" on the web ends the session, and the admin goes back to sign-in',
  { tag: '@auth' },
  async ({ page, env, signUpThroughApi, createOrganization }) => {
    account = newAccount()
    await signUpThroughApi(account, page.request)
    await createOrganization(page.request)
    await page.goto(`${env.adminUrl}/tasks`)
    await expect(adminAccountMenu(page, account.name)).toBeVisible()

    await page.goto('/tasks')
    await hydrated(page)
    await page.getByRole('button', { name: 'Sair' }).click()
    await landedOn(page).toMatch(webSignInPage(env))
    expect((await page.request.get(`${env.apiUrl}/me`)).status()).toBe(401)

    await page.goto(`${env.adminUrl}/tasks`)
    await landedOn(page).toMatch(webSignInPage(env))
    expect(new URL(await documentUrl(page)).search).toBe('')
  },
)

test(
  '"Sair" in the admin ends the session of the web too',
  { tag: '@auth' },
  async ({ page, env, signUpThroughApi, createOrganization }) => {
    account = newAccount()
    await signUpThroughApi(account, page.request)
    await createOrganization(page.request)
    await page.goto('/tasks')
    await expect(page.getByRole('heading', { level: 1, name: 'Tasks' })).toBeVisible()
    await expect(page.getByTestId('task-error')).toHaveCount(0)

    await page.goto(`${env.adminUrl}/tasks`)
    const accountMenu = adminAccountMenu(page, account.name)
    await reactHydrated(accountMenu)
    await accountMenu.click()
    await page.getByRole('menuitem', { name: 'Sair' }).click()
    await landedOn(page).toMatch(webSignInPage(env))

    await page.goto('/tasks')
    await expect(page.getByTestId('task-error')).toContainText(
      'Entre na sua conta para ver as tasks da sua organização.',
    )
  },
)

test(
  'a kept page on another host is never opened: the sign-in leads to the admin home',
  { tag: '@auth' },
  async ({ page, env, request, signUpThroughApi, createOrganization }) => {
    account = newAccount()
    await signUpThroughApi(account)
    await createOrganization(request)
    // Any navigation to a foreign origin is recorded and aborted before it leaves the machine.
    const navigations = recordNavigations(page)
    const appOrigins = [env.webUrl, env.apiUrl, env.adminUrl]
    const isForeign = (url: string) => !appOrigins.includes(new URL(url).origin)
    await page
      .context()
      .route('**/*', (route) =>
        route.request().isNavigationRequest() && isForeign(route.request().url()) ? route.abort() : route.fallback(),
      )
    // The return-to cookie written by hand, as a visitor (or a page on a sibling subdomain) could.
    await page
      .context()
      .addCookies([{ name: env.returnToCookie, value: 'https://evil.example/tasks', url: env.adminUrl }])

    await signInOnTheWeb(page, account)
    await landedOn(page).toMatch(adminTasksPage(env))
    await expect(page.getByRole('heading', { level: 1, name: 'Tasks' })).toBeVisible()
    expect(navigations.requested.filter(isForeign), 'a navigation targeted another origin').toEqual([])
  },
)
