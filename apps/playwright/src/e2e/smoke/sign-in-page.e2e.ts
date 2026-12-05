import { expect, hydrated, test } from '../../fixtures'

// A visitor without a session: a signed-in one may be sent away from /sign-in.
test.use({ storageState: { cookies: [], origins: [] } })

test('the sign-in page renders its heading and the form', { tag: '@smoke' }, async ({ page }) => {
  await page.goto('/sign-in')

  await expect(page.getByRole('heading', { level: 1, name: 'Entrar' })).toBeVisible()
  await expect(page.getByLabel('E-mail')).toBeVisible()
  await expect(page.getByLabel('Senha', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Entrar' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Criar conta' })).toHaveAttribute('href', '/sign-up')
  await hydrated(page)
})
