import { roleSchema } from '@tc96/auth-schemas/access'
import { type Account, adminTasksPage, expect, landedOn, newAccount, reactHydrated, test } from '../fixtures'

// An account with no organization never sees the admin's "Sem permissão": every private page sends it to the
// onboarding screen, which asks for the organization's name; creating it makes the account its owner, the organization
// the active one, and the admin opens on its tasks. The redirect is the guard of the private routes, run by the router
// in the browser.
test.use({ storageState: { cookies: [], origins: [] } })

let account: Account

test.beforeEach(() => {
  account = newAccount()
})

test.afterEach(async ({ cleanupUser }) => {
  await cleanupUser(account.email)
})

test(
  'an account with no organization lands on the onboarding screen from any private page, never on "Sem permissão"',
  { tag: '@organization' },
  async ({ page, env, signUpThroughApi }) => {
    await signUpThroughApi(account, page.request)

    for (const path of ['/tasks', '/users', '/invitations']) {
      await page.goto(`${env.adminUrl}${path}`)
      await landedOn(page).toBe(`${env.adminUrl}/onboarding`)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Crie a sua organização')
      await expect(page.getByText('Sem permissão')).toHaveCount(0)
    }
  },
)

test(
  'the onboarding screen creates the organization, its creator is the owner, and the admin opens on its tasks',
  { tag: '@organization' },
  async ({ page, env, signUpThroughApi }) => {
    // The slug starts with "e2e-", from the name: `cleanupUser` removes the organization once it has no member.
    const name = `E2E Onboarding ${crypto.randomUUID().slice(0, 8)}`
    await signUpThroughApi(account, page.request)
    await page.goto(`${env.adminUrl}/onboarding`)

    const submit = page.getByRole('button', { name: 'Criar organização' })
    await reactHydrated(submit)
    await page.getByRole('textbox', { name: 'Nome da organização' }).fill(name)
    await submit.click()

    await landedOn(page).toMatch(adminTasksPage(env))
    await expect(page.getByRole('heading', { level: 1, name: 'Tasks' })).toBeVisible()
    await expect(page.getByText('Nenhuma task ainda.')).toBeVisible()
    await expect(page.getByText(name, { exact: true })).toBeVisible()
    const member = await page.request.get(`${env.apiUrl}/api/auth/organization/get-active-member`)
    expect(await member.json()).toMatchObject({ role: roleSchema.enum.owner })
  },
)
