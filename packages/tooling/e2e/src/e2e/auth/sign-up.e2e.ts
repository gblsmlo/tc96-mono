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
  waitForMail,
  webSignInPage,
} from '../../fixtures'

// Journey 1 (#80): a visitor creates an account on the web, which opens no session until the email is verified
// (AUTH-03): the web shows its "Confira seu e-mail" screen and stays. A sign-in before the link is opened is refused
// with the hint to open it. The link the api sent (read from its log mailer's outbox) verifies the email, signs the
// browser in and lands on the admin, where the sign-up's `callbackURL` points. A new account belongs to no organization
// (AUTHZ-01), so the admin shows its "Sem permissão" page first; once the account owns an organization, "Verificar de
// novo" brings the list, with the user in it.
test.use({ storageState: { cookies: [], origins: [] } })

let account: Account

test.beforeEach(() => {
  account = newAccount()
})

test.afterEach(async ({ cleanupUser }) => {
  await cleanupUser(account.email)
})

// The web's check-email screen after a sign-up (#97): the header in the family's wording, and the status, focused,
// with the family's neutral text.
const CHECK_EMAIL_TITLE = 'Confirme seu e-mail'
const VERIFICATION_SENT =
  'Se este e-mail puder ser usado, enviamos um link para confirmá-lo. Confira sua caixa de entrada.'

test(
  'a new email creates the account, waits on "confirme seu e-mail", verifies it through the emailed link, lands on the admin without permission, and sees the users once it owns an organization',
  { tag: '@auth' },
  async ({ page, env, findUser, createOrganization }) => {
    await page.goto('/sign-up')
    await hydrated(page)
    await page.getByRole('textbox', { name: 'Nome' }).fill(account.name)
    await page.getByRole('textbox', { name: 'E-mail' }).fill(account.email)
    await page.getByLabel('Senha', { exact: true }).fill(account.password)
    await page.getByLabel('Confirmar senha', { exact: true }).fill(account.password)
    await page.getByRole('button', { name: 'Criar conta' }).click()

    // No session until the email is verified: the web stays on /sign-up, on its check-email screen.
    await expect(page.getByRole('heading', { level: 1, name: CHECK_EMAIL_TITLE })).toBeVisible()
    const checkEmail = page.getByRole('status').filter({ hasText: VERIFICATION_SENT })
    await expect(checkEmail).toBeVisible()
    await expect(checkEmail).toBeFocused()
    await expect(page.getByRole('button', { name: 'Criar conta' })).toHaveCount(0)
    await landedOn(page).toBe(`${env.webUrl}/sign-up`)
    expect((await page.request.get(`${env.apiUrl}/me`)).status()).toBe(401)
    // The account landed in the e2e database, through the api the web called.
    expect(await findUser(account.email)).toEqual(expect.objectContaining({ email: account.email }))

    // Signing in before opening the link is refused, with the hint to open it.
    await page.getByRole('link', { name: 'Voltar para entrar' }).click()
    await landedOn(page).toMatch(webSignInPage(env))
    await hydrated(page)
    await page.getByRole('textbox', { name: 'E-mail' }).fill(account.email)
    await page.getByLabel('Senha', { exact: true }).fill(account.password)
    await page.getByRole('button', { name: 'Entrar' }).click()
    const refused = page.getByRole('alert')
    await expect(refused).toBeVisible()
    await expect(refused).toContainText('Confirme seu e-mail antes de entrar. Abra o link que enviamos para você.')

    // The emailed link verifies the email, signs the browser in and goes to the sign-up's `callbackURL`, the admin.
    const { url } = await waitForMail('verification', account.email)
    await page.goto(url)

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
  },
)

// Since AUTH-03 a sign-up opens no session, so its page never navigates: neither its `onSuccess` nor
// `useRedirectSignedIn` runs. The double navigation of #93 is now the sign-in's alone (the `fixme` of sign-in.e2e.ts).
test('a sign-up that waits for verification never navigates', { tag: '@auth' }, async ({ page, env }) => {
  await page.goto('/sign-up')
  await hydrated(page)
  await page.getByRole('textbox', { name: 'Nome' }).fill(account.name)
  await page.getByRole('textbox', { name: 'E-mail' }).fill(account.email)
  await page.getByLabel('Senha', { exact: true }).fill(account.password)
  await page.getByLabel('Confirmar senha', { exact: true }).fill(account.password)
  const navigations = recordNavigations(page)
  // The order of the sign-up's answer and the session reads that follow it: the client refetches the session after a
  // sign-up, and only an answer to that refetch could start `useRedirectSignedIn`'s navigation.
  const answers: string[] = []
  page.on('response', (response) => {
    const { pathname } = new URL(response.url())
    if (pathname.endsWith('/api/auth/sign-up/email')) answers.push('sign-up')
    else if (pathname.endsWith('/api/auth/get-session')) answers.push('get-session')
  })
  await page.getByRole('button', { name: 'Criar conta' }).click()

  await expect(page.getByRole('status').filter({ hasText: VERIFICATION_SENT })).toBeVisible()
  // The session read after the sign-up has answered (no session), so a redirect it would start had its chance.
  await expect
    .poll(
      () => {
        const signUp = answers.indexOf('sign-up')
        return signUp >= 0 && answers.indexOf('get-session', signUp) > signUp
      },
      { message: 'the client never read the session again after the sign-up' },
    )
    .toBe(true)
  // `useRedirectSignedIn` waits one task before it navigates: let a few run in the page before looking.
  await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 100)))
  await landedOn(page).toBe(`${env.webUrl}/sign-up`)
  expect(navigations.requested).toEqual([])
  expect(navigations.failed).toEqual([])
})
