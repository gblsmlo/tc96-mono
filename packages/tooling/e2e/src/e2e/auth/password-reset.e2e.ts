import {
  type Account,
  adminUsersPage,
  expect,
  hydrated,
  landedOn,
  newAccount,
  test,
  uniqueEmail,
  waitForMail,
} from '../../fixtures'
import { lastMessage, readMailbox } from '../../mailbox'

// Journey (#71): a visitor who forgot the password asks for a link on the web, opens the link the api sent (read from
// its log mailer's outbox), sets a new password, and signs in with it; the old password no longer signs in, and the
// link cannot be used twice.
test.use({ storageState: { cookies: [], origins: [] } })

let account: Account

test.beforeEach(async ({ request, signUpThroughApi, createOrganization }) => {
  account = newAccount()
  // A verified account, through the api; the test's own `request`, so the browser starts without a session.
  await signUpThroughApi(account)
  // AUTHZ-01: the account owns an organization, which the sign-in activates, so the admin lists the users.
  await createOrganization(request)
})

test.afterEach(async ({ cleanupUser }) => {
  await cleanupUser(account.email)
})

const NEUTRAL = 'Se houver uma conta com esse e-mail, enviamos um link para redefinir a senha.'

test(
  'forgot password, reset through the emailed link, sign in with the new password; the old one fails',
  { tag: '@auth' },
  async ({ page, env, playwright }) => {
    const newPassword = `${account.password}-new`

    await page.goto('/sign-in')
    await hydrated(page)
    await page.getByRole('link', { name: 'Esqueceu a senha?' }).click()
    await landedOn(page).toBe(`${env.webUrl}/forgot-password`)
    await hydrated(page)
    await page.getByRole('textbox', { name: 'Email' }).fill(account.email)
    await page.getByRole('button', { name: 'Enviar link' }).click()
    await expect(page.getByRole('status').filter({ hasText: NEUTRAL })).toBeVisible()

    // The link goes to the api, which checks the token and sends the browser to the web's /reset-password?token=.
    const { url } = await waitForMail('reset', account.email)
    await page.goto(url)
    await hydrated(page)
    // The page read the token and dropped it from the address bar.
    await landedOn(page).toBe(`${env.webUrl}/reset-password`)
    await page.getByLabel('Nova senha', { exact: true }).fill(newPassword)
    await page.getByRole('button', { name: 'Redefinir senha' }).click()

    // On /sign-in, which says the password changed and drops its flag.
    await expect(page.getByText('Sua senha foi alterada. Entre com a nova senha.')).toBeVisible()
    await landedOn(page).toBe(`${env.webUrl}/sign-in`)
    await hydrated(page)
    await page.getByRole('textbox', { name: 'Email' }).fill(account.email)
    await page.getByLabel('Senha', { exact: true }).fill(newPassword)
    await page.getByRole('button', { name: 'Entrar' }).click()
    await landedOn(page).toMatch(adminUsersPage(env))
    await expect(page.getByRole('heading', { level: 1, name: 'Usuários' })).toBeVisible()

    // The old password no longer signs in (a client with no cookie, so nothing of the browser's session helps).
    const api = await playwright.request.newContext({
      baseURL: env.apiUrl,
      extraHTTPHeaders: { origin: env.webUrl },
      storageState: { cookies: [], origins: [] },
    })
    try {
      const old = await api.post('/api/auth/sign-in/email', {
        data: { email: account.email, password: account.password },
      })
      expect(old.status()).toBe(401)
      expect(await old.json()).toMatchObject({ code: 'INVALID_EMAIL_OR_PASSWORD' })
    } finally {
      await api.dispose()
    }

    // The link was spent: opening it again lands on the invalid-link state.
    await page.goto(url)
    await hydrated(page)
    await landedOn(page).toBe(`${env.webUrl}/reset-password`)
    await expect(
      page.getByRole('alert').filter({ hasText: 'Este link é inválido ou expirou. Peça um novo.' }),
    ).toBeVisible()
    await expect(page.getByRole('link', { name: 'Pedir um novo link' })).toHaveAttribute('href', '/forgot-password')
  },
)

test(
  'an email with no account gets the same neutral screen, and no link is sent',
  { tag: '@auth' },
  async ({ page }) => {
    const nobody = uniqueEmail()
    await page.goto('/forgot-password')
    await hydrated(page)
    await page.getByRole('textbox', { name: 'Email' }).fill(nobody)
    await page.getByRole('button', { name: 'Enviar link' }).click()

    await expect(page.getByRole('status').filter({ hasText: NEUTRAL })).toBeVisible()
    expect(lastMessage(readMailbox(), 'reset', nobody)).toBeUndefined()
  },
)
