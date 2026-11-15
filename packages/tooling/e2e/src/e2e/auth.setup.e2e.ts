import { adminUsersPage, expect, hydrated, landedOn, test as setup } from '../fixtures'
import { SESSION_FILE, sessionUser } from '../session-user'

// The session every `chromium` spec starts from: the account comes from the api (no UI to wait for), owns an
// organization made through the api (AUTHZ-01: the users routes answer 403 to a user with none), the sign-in goes
// through the web's form, as a visitor's does, and lands on the admin's users screen.
setup(
  'signs the session user in through the web and saves the session',
  async ({ page, request, env, cleanupUser, createOrganization, findUser }) => {
    await cleanupUser(sessionUser.email)
    const signUp = await request.post(`${env.apiUrl}/api/auth/sign-up/email`, {
      data: sessionUser,
      headers: { origin: env.webUrl },
    })
    expect(signUp.status(), await signUp.text()).toBe(200)
    // The api wrote to the e2e database: one reused from a dev session, on another database, fails here.
    expect(await findUser(sessionUser.email), `the api on ${env.apiUrl} did not write to ${env.databaseName}`).toEqual(
      expect.objectContaining({ email: sessionUser.email }),
    )

    // The sign-up session is on `request`: its user becomes the owner; the sign-in below activates the organization.
    await createOrganization(request)

    await page.goto('/sign-in')
    await hydrated(page)
    await page.getByLabel('Email').fill(sessionUser.email)
    await page.getByLabel('Senha', { exact: true }).fill(sessionUser.password)
    await page.getByRole('button', { name: 'Entrar' }).click()
    // `landedOn`, not `waitForURL`: the web navigates twice after signing in, and the second aborts the first.
    await landedOn(page).toMatch(adminUsersPage(env))
    await expect(page.getByRole('heading', { level: 1, name: 'Usuários' })).toBeVisible()

    // The cookie the api set while the visitor was on the web is what the next specs carry.
    const me = await page.request.get(`${env.apiUrl}/me`)
    expect(me.status()).toBe(200)
    expect(await me.json()).toMatchObject({ email: sessionUser.email })
    expect((await page.request.get(`${env.apiUrl}/users?limit=20&offset=0`)).status()).toBe(200)

    await page.context().storageState({ path: SESSION_FILE })
  },
)
