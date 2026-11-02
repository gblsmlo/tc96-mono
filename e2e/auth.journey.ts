import { expect, type Page, test } from '@playwright/test'
import { ADMIN_URL, OWNER, SEEDED_SLUG, WEB_URL } from './env'

// What could go wrong here: the session cookie the api sets while the visitor is on the web never reaches the admin,
// the redirect hand-off loses the page the visitor asked for, or logging out leaves the cookie in the browser.
// Each journey says what a lower level misses (ADR-0008, decision 3).

const signIn = async (page: Page, email: string, password: string) => {
  await page.getByLabel('E-mail').fill(email)
  await page.getByLabel('Senha', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Entrar' }).click()
}

const signedInAs = (page: Page, email: string) => page.getByText(email, { exact: true })

test('C161: a visitor asking for an admin page signs in on the web and lands on that page signed in', async ({
  page,
}) => {
  // Beats: the api tests and the web form's component test never carry the cookie from the api's host to the admin's.
  const target = `${ADMIN_URL}/${SEEDED_SLUG}/tasks`
  await page.goto(target)

  await expect(page).toHaveURL(new RegExp(`^${WEB_URL}/login\\?redirect=`))
  expect(new URL(page.url()).searchParams.get('redirect')).toContain(`/${SEEDED_SLUG}/tasks`)

  await signIn(page, OWNER.email, OWNER.password)

  // The tasks page adds its default search params (`?layout=list…`), so the path is what must match.
  await expect(page).toHaveURL(new RegExp(`^${target}(\\?|$)`))
  // The app shell, with the signed-in user, is what the admin guard renders; the list inside is the tasks layer's.
  await expect(signedInAs(page, OWNER.email)).toBeVisible()
})

test('C162: a new visitor signs up on the web, creates a workspace in onboarding and lands on its home', async ({
  page,
}) => {
  // Beats: the guard tests fake the session; only a browser hands the web's fresh session over to the admin guard.
  await page.goto(`${WEB_URL}/signup`)
  await page.getByLabel('Nome').fill('Ana Teste')
  await page.getByLabel('E-mail').fill(`ana.${Date.now()}@teste.test`)
  await page.getByLabel('Senha', { exact: true }).fill('uma-senha-longa-123')
  await page.getByRole('button', { name: 'Criar conta' }).click()

  await expect(page).toHaveURL(`${ADMIN_URL}/onboarding`)

  // The slug following the name proves the form hydrated: a submit before that is a native GET, not the mutation.
  await expect(async () => {
    // Emptied first: a fill that leaves the value unchanged raises no change event for React.
    await page.getByLabel('Nome do workspace').fill('')
    await page.getByLabel('Nome do workspace').fill('Estúdio Teste')
    await expect(page.getByLabel('Endereço')).toHaveValue('estudio-teste', { timeout: 1000 })
  }).toPass()
  await page.getByRole('button', { name: 'Criar workspace' }).click()

  await expect(page).toHaveURL(`${ADMIN_URL}/estudio-teste`)
})

test('C163: logging out lands on the web login, and an admin page sends the user back to login', async ({ page }) => {
  // Beats: the sign-out unit tests stop at the Set-Cookie header; only the browser shows the cookie really cleared.
  await page.goto(`${WEB_URL}/login`)
  await signIn(page, OWNER.email, OWNER.password)
  await page.waitForURL(`${ADMIN_URL}/**`)
  await page.goto(`${ADMIN_URL}/${SEEDED_SLUG}/tasks`)
  await expect(signedInAs(page, OWNER.email)).toBeVisible()

  // A click before hydration opens nothing: retry it until the menu is open.
  const logout = page.getByRole('menuitem', { name: 'Sair' })
  await expect(async () => {
    await signedInAs(page, OWNER.email).click()
    await expect(logout).toBeVisible({ timeout: 1000 })
  }).toPass()
  await logout.click()

  await expect(page).toHaveURL(new RegExp(`^${WEB_URL}/login`))

  await page.goto(`${ADMIN_URL}/${SEEDED_SLUG}/tasks`)
  await expect(page).toHaveURL(new RegExp(`^${WEB_URL}/login\\?redirect=`))
})
