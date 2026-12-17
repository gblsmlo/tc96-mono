import { type Account, expect, newAccount, reactHydrated, test } from '../fixtures'

// The platform admin opens the admin's platform screen, sees a user of another organization, and bans them: the
// user's session ends and the next sign-in is refused, until the unban. Anyone else, an organization's owner
// included, gets "Sem permissão" on the same screen.
test.use({ storageState: { cookies: [], origins: [] } })

let operator: Account
let target: Account

test.beforeEach(() => {
  operator = newAccount()
  target = newAccount()
})

test.afterEach(async ({ cleanupUser }) => {
  await cleanupUser(operator.email)
  await cleanupUser(target.email)
})

test(
  "the platform admin bans a user of another organization: the user's session ends and sign-in is refused until the unban",
  { tag: '@platform' },
  async ({ page, playwright, env, signUpThroughApi, createOrganization, grantPlatformAdmin }) => {
    await signUpThroughApi(operator, page.request)
    await createOrganization(page.request)
    await grantPlatformAdmin(operator.email)

    const targetApi = await playwright.request.newContext({
      baseURL: env.apiUrl,
      extraHTTPHeaders: { origin: env.webUrl },
      storageState: { cookies: [], origins: [] },
    })
    try {
      await signUpThroughApi(target, targetApi)
      await createOrganization(targetApi)
      const signIn = () =>
        targetApi.post('/api/auth/sign-in/email', { data: { email: target.email, password: target.password } })

      await page.goto(`${env.adminUrl}/platform`)
      const table = page.getByRole('table', { name: 'Plataforma' })
      await expect(table).toContainText(`${operator.name} (você)`)
      await expect(table).toContainText(target.email)
      const ban = page.getByRole('button', { name: `Banir ${target.name}` })
      await reactHydrated(ban)
      await ban.click()
      await expect(page.getByRole('status').filter({ hasText: `${target.name} foi banida` })).toBeVisible()
      await expect(page.getByRole('button', { name: `Desbanir ${target.name}` })).toBeVisible()

      expect(await (await targetApi.get('/api/auth/get-session')).json()).toBeNull()
      const refused = await signIn()
      expect(refused.status()).toBe(403)
      expect(await refused.json()).toMatchObject({ code: 'BANNED_USER' })

      await page.getByRole('button', { name: `Desbanir ${target.name}` }).click()
      await expect(page.getByRole('status').filter({ hasText: `${target.name} pode entrar de novo.` })).toBeVisible()
      expect((await signIn()).status()).toBe(200)
    } finally {
      await targetApi.dispose()
    }
  },
)

test(
  'an organization owner who is not a platform admin gets "Sem permissão" on the platform screen',
  { tag: '@platform' },
  async ({ page, env, signUpThroughApi, createOrganization }) => {
    await signUpThroughApi(operator, page.request)
    await createOrganization(page.request)

    await page.goto(`${env.adminUrl}/platform`)
    await expect(page.getByRole('heading', { level: 1, name: 'Sem permissão' })).toBeVisible()
    await expect(page.getByText('Só quem administra a plataforma vê esta tela.')).toBeVisible()
    await expect(page.getByRole('table', { name: 'Plataforma' })).toHaveCount(0)
  },
)
