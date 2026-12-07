import { landedOn, reactHydrated } from '../fixtures'
import { expect, test } from './users-fixtures'

// USERS-ADMIN-08: the route pages read the router and the cache the loader filled; only the browser runs them.
test.use({ storageState: { cookies: [], origins: [] } })

test(
  "a member's link opens the edit screen, with the name the api stored",
  { tag: '@users' },
  async ({ page, env, owner, findUser }) => {
    const stored = await findUser(owner.email)
    await page.goto(`${env.adminUrl}/users`)

    const link = page.getByTestId('users').getByRole('link', { name: owner.name })
    await reactHydrated(link)
    await link.click()

    await landedOn(page).toBe(`${env.adminUrl}/users/${stored?.id}`)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Editar usuário')
    await expect(page.getByLabel('Nome')).toHaveValue(owner.name)
  },
)
