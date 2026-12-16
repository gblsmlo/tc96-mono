import {
  type Account,
  adminAccountMenu,
  documentUrl,
  expect,
  landedOn,
  newAccount,
  reactHydrated,
  test,
  webSignInPage,
} from '../fixtures'

// Journey 5 (#80): signing out of the admin ends the session, on the server too.
test.use({ storageState: { cookies: [], origins: [] } })

let account: Account

test.beforeEach(async ({ page, signUpThroughApi }) => {
  account = newAccount()
  // Through `page.request`: the sign-up's session cookie lands in the browser context.
  await signUpThroughApi(account, page.request)
})

test.afterEach(async ({ cleanupUser }) => {
  await cleanupUser(account.email)
})

test(
  '"Sair" ends the session, and the next admin route goes back to sign-in',
  { tag: '@auth' },
  async ({ page, playwright, env }) => {
    // The account menu sits in the sidebar of a main section; under the settings sections (`/users`) it is not shown.
    await page.goto(`${env.adminUrl}/tasks`)
    await expect(adminAccountMenu(page, account.name)).toBeVisible()
    // A second client holding the cookies the browser has now: it opens the session until the sign-out.
    const replay = await playwright.request.newContext({
      storageState: { cookies: await page.context().cookies(env.apiUrl), origins: [] },
    })
    try {
      expect((await replay.get(`${env.apiUrl}/me`)).status()).toBe(200)

      // "Sair" sits in the account menu of the sidebar.
      const accountMenu = adminAccountMenu(page, account.name)
      await reactHydrated(accountMenu)
      await accountMenu.click()
      await page.getByRole('menuitem', { name: 'Sair' }).click()

      // Out to the web's sign-in.
      await landedOn(page).toMatch(webSignInPage(env))
      await expect(page.getByRole('button', { name: 'Entrar' })).toBeVisible()

      // The browser's session is gone ...
      expect((await page.request.get(`${env.apiUrl}/me`)).status()).toBe(401)
      // ... and so is the server's: the cookies held before signing out no longer open it.
      expect((await replay.get(`${env.apiUrl}/me`)).status()).toBe(401)
    } finally {
      await replay.dispose()
    }

    // The next admin route goes back to sign-in; the page asked rides in the admin's cookie, not in the URL.
    await page.goto(`${env.adminUrl}/tasks`)
    await landedOn(page).toMatch(webSignInPage(env))
    expect(new URL(await documentUrl(page)).search).toBe('')
    const kept = (await page.context().cookies(env.adminUrl)).find((cookie) => cookie.name === env.returnToCookie)
    // The admin's router adds the list's default search before the guard runs.
    expect(decodeURIComponent(kept?.value ?? '')).toBe(`${env.adminUrl}/tasks?limit=20&offset=0`)
  },
)
