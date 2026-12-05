import { expect, hydrated, test } from '../../fixtures'

// Journey 8 (#80): in forced colors, the focus of the "Criar conta" link stays visible from the keyboard (#75: the ring
// is a box-shadow, which forced colors drop, so the outline must not be `none`).
test.use({ storageState: { cookies: [], origins: [] } })

test('tabbing to "Criar conta" in forced colors shows an outline', { tag: '@auth' }, async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' })
  await page.goto('/sign-in')
  await hydrated(page)
  // The form shows once the session is known to be absent; the link comes after it in the tab order.
  await expect(page.getByRole('button', { name: 'Entrar' })).toBeVisible()

  const link = page.getByRole('link', { name: 'Criar conta' })
  // From the keyboard only: Tab until the link has the focus (email, password, its toggle, Entrar, then the link).
  for (let presses = 0; presses < 10; presses += 1) {
    if (await link.evaluate((element) => element.matches(':focus'))) break
    await page.keyboard.press('Tab')
  }
  await expect(link).toBeFocused()

  // Focused from the keyboard, so `:focus-visible` matches: the state the outline is drawn for.
  await expect(link.and(page.locator(':focus-visible'))).toBeVisible()
  await expect(link).not.toHaveCSS('outline-style', 'none')
  await expect(link).not.toHaveCSS('outline-width', '0px')
})
