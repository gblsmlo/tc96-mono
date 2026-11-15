import type { Page } from '@playwright/test'
import {
  type Account,
  adminUsersPage,
  documentUrl,
  expect,
  hydrated,
  landedOn,
  newAccount,
  test,
  webSignInPage,
} from '../../fixtures'

// Journey 4 (#80): an admin route without a session goes to the web's sign-in, which comes back to it; a
// `?redirect=` to another origin comes back to the admin's home instead.
test.use({ storageState: { cookies: [], origins: [] } })

let account: Account

test.beforeEach(async ({ signUpThroughApi }) => {
  account = newAccount()
  await signUpThroughApi(account)
})

test.afterEach(async ({ cleanupUser }) => {
  await cleanupUser(account.email)
})

const signInOnTheWeb = async (page: Page, { email, password }: Account) => {
  await hydrated(page)
  await page.getByRole('textbox', { name: 'Email' }).fill(email)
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
    // Once hydrated, the link to the other auth page carries the same redirect.
    await hydrated(page)
    await expect(page.getByRole('link', { name: 'Crie uma' })).toHaveAttribute(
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
    // Any navigation away from the three apps fails the test, instead of waiting for a DNS error.
    const leftTheApps: string[] = []
    page.on('framenavigated', (frame) => {
      if (frame !== page.mainFrame() || frame.url() === 'about:blank') return
      if (![env.webUrl, env.adminUrl].includes(new URL(frame.url()).origin)) leftTheApps.push(frame.url())
    })

    await page.goto(`/sign-in?${new URLSearchParams({ redirect })}`)
    // The refused value is not carried to the other auth page either (the guarded test above shows one that is).
    await hydrated(page)
    await expect(page.getByRole('textbox', { name: 'Email' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Crie uma' })).toHaveAttribute('href', '/sign-up')
    await signInOnTheWeb(page, account)

    // The admin's home (`/`) sends a signed-in visitor to its users list.
    await landedOn(page).toMatch(adminUsersPage(env))
    await expect(page.getByRole('heading', { level: 1, name: 'Usuários' })).toBeVisible()
    expect(leftTheApps).toEqual([])
  })
}
