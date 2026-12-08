import { reactHydrated } from '../fixtures'
import { expect, test } from './users-fixtures'

// USERS-ADMIN-07: the form's submit is an event handler, so only the browser proves it.
test.use({ storageState: { cookies: [], origins: [] } })

test(
  'saving a new name shows the notice, and the list the visitor goes back to shows it',
  { tag: '@users' },
  async ({ page, env, orgOwner }) => {
    // The list is read first, so its answer sits in the cache when the visitor comes back to it.
    await page.goto(`${env.adminUrl}/users`)
    const link = page.getByTestId('users').getByRole('link', { name: orgOwner.name })
    await reactHydrated(link)
    await link.click()

    const renamed = `${orgOwner.name} Renomeada`
    const save = page.getByRole('button', { name: 'Salvar' })
    await reactHydrated(save)
    await page.getByLabel('Nome').fill(renamed)
    await save.click()
    await expect(page.getByRole('status')).toHaveText('Usuário atualizado.')

    // A client-side navigation: without the write's invalidation, the list would come from the cache, with the old name.
    await page.getByRole('link', { name: 'Voltar para a lista' }).click()
    await expect(page.getByTestId('users').getByRole('link', { name: renamed })).toBeVisible()
  },
)
