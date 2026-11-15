import { adminUsersPage, expect, hydrated, landedOn, test as setup } from '../fixtures'
import { SESSION_FILE, sessionUser } from '../session-user'

// The session every `chromium` spec starts from: the account comes from the api (no UI to wait for), the sign-in goes
// through the web's form, as a visitor's does, and lands on the admin.
setup(
  'signs the session user in through the web and saves the session',
  async ({ page, env, cleanupUser, signUpThroughApi }) => {
    await cleanupUser(sessionUser.email)
    // Through the api, verified by the link the log mailer wrote (AUTH-03): an unverified email cannot sign in. It
    // also checks the api wrote to the e2e database: one reused from a dev session, on another database, fails here.
    await signUpThroughApi(sessionUser)

    await page.goto('/sign-in')
    await hydrated(page)
    await page.getByLabel('Email').fill(sessionUser.email)
    await page.getByLabel('Senha', { exact: true }).fill(sessionUser.password)
    await page.getByRole('button', { name: 'Entrar' }).click()
    // `landedOn`, not `waitForURL`: the web navigates twice after signing in, and the second aborts the first.
    await landedOn(page).toMatch(adminUsersPage(env))

    // The cookie the api set while the visitor was on the web is what the next specs carry.
    const me = await page.request.get(`${env.apiUrl}/me`)
    expect(me.status()).toBe(200)
    expect(await me.json()).toMatchObject({ email: sessionUser.email })

    await page.context().storageState({ path: SESSION_FILE })
  },
)
