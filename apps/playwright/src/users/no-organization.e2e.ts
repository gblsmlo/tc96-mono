import { reactHydrated } from '../fixtures'
import { expect, test } from './users-fixtures'

// USERS-ADMIN-09 and USERS-ADMIN-10: the 403 travels from the loader through the query cache to the page, and the
// check-again button is an event handler; both need the browser.
test.use({ storageState: { cookies: [], origins: [] } })

test(
  'an account with no organization sees "Sem permissão" on /users, with the reason',
  { tag: '@users' },
  async ({ page, env, outsider: _outsider }) => {
    await page.goto(`${env.adminUrl}/users`)

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sem permissão')
    await expect(page.getByText('Sua conta ainda não faz parte de nenhuma organização.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Verificar de novo' })).toBeVisible()
  },
)

test(
  '"Verificar de novo" shows the members once the account has an organization',
  { tag: ['@users', '@regression'] },
  async ({ page, env, outsider, createOrganization }) => {
    await page.goto(`${env.adminUrl}/users`)
    const checkAgain = page.getByRole('button', { name: 'Verificar de novo' })
    await reactHydrated(checkAgain)

    // The 403 is now in the query cache, fresh for 30 s: the button must drop it, not only rerun the loader.
    await createOrganization(page.request)
    await checkAgain.click()

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Usuários')
    await expect(page.getByTestId('users').getByRole('link', { name: outsider.name })).toBeVisible()
  },
)
