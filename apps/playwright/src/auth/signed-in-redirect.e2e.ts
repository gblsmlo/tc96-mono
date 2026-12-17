import { type Account, adminAccountMenu, adminTasksPage, expect, landedOn, newAccount, test } from '../fixtures'

// Journey 3 (#80): a visitor who already has a session opens an auth page and is sent to the admin, and the form
// never shows, not even for a frame.
test.use({ storageState: { cookies: [], origins: [] } })

/** What the probe below reads of the page's global scope (this workspace compiles without the DOM types). */
type FormProbeScope = {
  location: { origin: string; href: string }
  document: { querySelector: (selector: string) => unknown }
  MutationObserver: new (callback: () => void) => { observe: (target: unknown, options: object) => void }
  reportFormSeen: (url: string) => void
}

let account: Account

test.beforeEach(async ({ page, signUpThroughApi, createOrganization }) => {
  account = newAccount()
  // Through `page.request`: Better Auth signs the new account in, and its cookie lands in the browser context. It owns
  // an organization, so the admin opens on its tasks rather than on the onboarding screen.
  await signUpThroughApi(account, page.request)
  await createOrganization(page.request)
})

test.afterEach(async ({ cleanupUser }) => {
  await cleanupUser(account.email)
})

for (const path of ['/sign-in', '/sign-up']) {
  test(
    `a signed-in visitor opening ${path} goes to the admin, and the form never shows`,
    { tag: '@auth' },
    async ({ page, env }) => {
      // A probe in every document of the web: it reports any <form> the moment it enters the DOM, so a form shown for a
      // single frame between two renders still counts. A CSS query on purpose: it runs inside the page, where no
      // locator does, and the auth forms are the only <form> of these pages.
      const formsSeen: string[] = []
      await page.exposeBinding('reportFormSeen', (_source, url: string) => {
        formsSeen.push(url)
      })
      await page.addInitScript((webOrigin) => {
        const scope = globalThis as unknown as FormProbeScope
        if (scope.location.origin !== webOrigin) return
        const report = () => {
          if (scope.document.querySelector('form')) scope.reportFormSeen(scope.location.href)
        }
        new scope.MutationObserver(report).observe(scope.document, { childList: true, subtree: true })
      }, env.webUrl)

      // The session read waits until the page shows it is checking it: the status, never the form.
      let releaseSession!: () => void
      const sessionHeld = new Promise<void>((resolve) => {
        releaseSession = resolve
      })
      await page.route(`${env.apiUrl}/api/auth/get-session**`, async (route) => {
        await sessionHeld
        await route.continue()
      })

      await page.goto(path)
      await expect(page.getByRole('status')).toHaveText('Verificando sua sessão…')
      await expect(page.getByRole('button', { name: /^(Entrar|Criar conta)$/ })).toHaveCount(0)
      releaseSession()

      await landedOn(page).toMatch(adminTasksPage(env))
      await expect(adminAccountMenu(page, account.name)).toBeVisible()
      expect(formsSeen, 'the auth form showed before the redirect').toEqual([])
    },
  )
}
