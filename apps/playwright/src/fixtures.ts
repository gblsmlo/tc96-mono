import { type APIRequestContext, test as base, expect, type Locator, type Page } from '@playwright/test'
import type { Database } from '@tc96/database'
import { platformRoleSchema } from '@tc96/auth-schemas/access'
import { members, organizations, users } from '@tc96/database/schemas'
import { and, eq, like, notExists } from 'drizzle-orm'
import { openE2eDatabase } from './e2e-database'
import { readE2eEnv, type E2eEnv } from './env'
import { lastMessage, MAIL_OUTBOX_FILE, type OutboxMessage, readMailbox } from './mailbox'

/** A fresh address per call, so two tests never fight over one row. */
export const uniqueEmail = () => `e2e+${crypto.randomUUID()}@example.com`

/**
 * Waits until every Astro island of the page has hydrated (Astro drops the `ssr` attribute then): a click before that
 * submits the server-rendered form natively instead of through React.
 */
export const hydrated = (page: Page) => expect(page.locator('astro-island[ssr]')).toHaveCount(0)

/**
 * Waits until React has hydrated `element` (React DOM attaches its props to the node then): the admin server-renders
 * its pages, and a click before hydration lands on a button with no handler yet. The admin has no Astro-style marker,
 * so this reads React DOM's own `__reactProps$` key, on the one element the test is about to use.
 */
export const reactHydrated = (element: Locator) =>
  expect
    .poll(
      // Each attempt waits at most 1 s for the element, so a detached or missing one fails the attempt instead of
      // hanging it (a locator's own wait has no limit here: `actionTimeout` is 0). `expect.poll` stops at a thrown
      // error, so a timed-out attempt answers `false` and the next one runs.
      () =>
        element
          .evaluate((node) => Object.keys(node).some((key) => key.startsWith('__reactProps$')), undefined, {
            timeout: 1_000,
          })
          .catch(() => false),
      { message: 'React never hydrated the element', timeout: 15_000 },
    )
    .toBe(true)

/** The URL of the document the page shows, read from the document itself; `''` while none answers (mid-navigation). */
export const documentUrl = (page: Page) =>
  page.evaluate(() => (globalThis as unknown as { location: { href: string } }).location.href).catch(() => '')

/**
 * Where a journey lands after a click that changes apps, polled from the document itself for up to 15 s (a dev server
 * compiles a page on its first request): `await landedOn(page).toMatch(adminTasksPage(env))`. Neither `waitForURL`
 * nor `toHaveURL`: a successful sign-in on the web navigates twice and the second aborts the first (see the `fixme`
 * in `auth/sign-in.e2e.ts`), so `waitForURL` fails on the aborted one, and Playwright's own `page.url()` was seen
 * to stay on the page left while the admin was already showing (once in about 30 landings).
 */
export const landedOn = (page: Page) => expect.poll(() => documentUrl(page), { timeout: 15_000 })

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')

/** The admin's tasks list, where its home (`/`) sends a signed-in visitor, whatever its query. */
export const adminTasksPage = (env: E2eEnv) => new RegExp(`^${escapeRegExp(env.adminUrl)}/tasks(\\?.*)?$`)

/** The account menu of the admin's sidebar, named by the signed-in user: it opens "Configurações" and "Sair". */
export const adminAccountMenu = (page: Page, name: string) => page.getByRole('button', { name })

/** The web's sign-in page, whatever its `?redirect=`. */
export const webSignInPage = (env: E2eEnv) => new RegExp(`^${escapeRegExp(env.webUrl)}/sign-in(\\?.*)?$`)

/**
 * Records the main frame's navigations from now on: every document request (`requested`, redirect hops included) and
 * every one that failed (`failed`, such as one another navigation aborted, `net::ERR_ABORTED`).
 */
export const recordNavigations = (page: Page) => {
  const requested: string[] = []
  const failed: string[] = []
  page.on('request', (request) => {
    if (request.isNavigationRequest() && request.frame() === page.mainFrame()) requested.push(request.url())
  })
  page.on('requestfailed', (request) => {
    if (request.isNavigationRequest() && request.frame() === page.mainFrame())
      failed.push(`${request.url()} ${request.failure()?.errorText ?? ''}`.trim())
  })
  return { requested, failed }
}

/**
 * The newest message of `kind` the api's log mailer wrote for `to`, polled from its outbox for up to 5 s. Fails with
 * the way out when none comes: a reused api started without `MAIL_OUTBOX_FILE` writes no outbox.
 */
export const waitForMail = async <K extends OutboxMessage['kind']>(kind: K, to: string) => {
  let found: (OutboxMessage & { kind: K }) | undefined
  await expect
    .poll(() => (found = lastMessage(readMailbox(), kind, to)) !== undefined, {
      message: `no ${kind} email for ${to} in ${MAIL_OUTBOX_FILE}: a reused api must run with MAIL_OUTBOX_FILE set to it (README)`,
      timeout: 5_000,
    })
    .toBe(true)
  return found as OutboxMessage & { kind: K }
}

/** The credentials of one test's account. */
export type Account = { name: string; email: string; password: string }

/**
 * A new account for one test: `uniqueEmail()`, and a name that tells it apart in the admin's list. Nothing is written
 * until the test signs it up, through the web's form or `signUpThroughApi`.
 */
export const newAccount = (): Account => {
  const tag = crypto.randomUUID().slice(0, 8)
  return { name: `Pessoa E2E ${tag}`, email: uniqueEmail(), password: `e2e-password-${tag}` }
}

/** The `origin` header of a call to the api's `/api/auth/*`: Better Auth refuses an untrusted one. */
const fromWeb = (env: E2eEnv) => ({ origin: env.webUrl })

type StoredUser = { id: number; email: string }

/** The slug prefix of every organization `createOrganization` makes, so `cleanupUser` finds the orphans. */
const E2E_SLUG = 'e2e-'

type TestFixtures = {
  /**
   * Creates `account` through the api's sign-up (no UI to wait for), checks it landed in the e2e database, and opens
   * the verification link the api's log mailer wrote (AUTH-03), which verifies the email and signs it in: the session
   * cookie lands in `request` (the test's own `request` by default; pass `page.request` to sign the page's browser
   * context in). With `{ verify: false }` the account stays unverified and signed out: it cannot sign in yet. The new
   * user belongs to no organization: the users routes answer it 403 until `createOrganization` (AUTHZ-01).
   */
  signUpThroughApi: (account: Account, request?: APIRequestContext, options?: { verify?: boolean }) => Promise<void>
  /**
   * Opens, through `request`, the newest verification link the api's log mailer wrote for `email`: the email is
   * verified and `request` signed in (Better Auth's `autoSignInAfterVerification`).
   */
  verifyEmail: (email: string, request?: APIRequestContext) => Promise<void>
  /**
   * Deletes the user with that email, if any (sessions, accounts and memberships go with it, by cascade), and every
   * organization `createOrganization` made that has no member left.
   */
  cleanupUser: (email: string) => Promise<void>
  /**
   * Creates an organization through the api, as the user signed in on `request` (the `request` fixture after a
   * sign-up, or `page.request` after a sign-in through the web): the user becomes its owner, and the organization the
   * active one of that session; a later sign-in activates it too (AUTHZ-01). The users routes, and the admin's users
   * screens, answer 403 to a user with no organization.
   */
  createOrganization: (request: APIRequestContext) => Promise<{ id: string; slug: string }>
  /**
   * The user with that email in the e2e database, or `undefined`: proves a write through the api landed here, so an
   * api reused on another database fails the spec instead of passing on the wrong one.
   */
  findUser: (email: string) => Promise<StoredUser | undefined>
  /**
   * Makes the user with that email a platform admin, as whoever operates the database does (no route grants it): the
   * next request of any of the user's sessions reads the new role.
   */
  grantPlatformAdmin: (email: string) => Promise<void>
}

type WorkerFixtures = {
  env: E2eEnv
  /** The e2e database, as the api sees it (`tc96_api`): `createDb` in this worker, under Bun, no process spawned. */
  db: Database
}

export const test = base.extend<TestFixtures, WorkerFixtures>({
  env: [
    // The empty pattern is on purpose: Playwright reads the fixtures a function needs from it.
    async ({}, use) => use(readE2eEnv()),
    { scope: 'worker' },
  ],
  db: [
    async ({ env }, use) => {
      // No spec deletes anything before the server confirms which database this connection reached.
      const db = await openE2eDatabase(env.E2E_DATABASE_URL, env.databaseName)
      await use(db)
      await db.$client.close()
    },
    { scope: 'worker' },
  ],
  cleanupUser: async ({ db }, use) => {
    await use(async (email) => {
      await db.delete(users).where(eq(users.email, email))
      await db
        .delete(organizations)
        .where(
          and(
            like(organizations.slug, `${E2E_SLUG}%`),
            notExists(db.select().from(members).where(eq(members.organizationId, organizations.id))),
          ),
        )
    })
  },
  createOrganization: async ({ env }, use) => {
    await use(async (request) => {
      const slug = `${E2E_SLUG}${crypto.randomUUID()}`
      const res = await request.post(`${env.apiUrl}/api/auth/organization/create`, {
        data: { name: slug, slug },
        headers: { origin: env.webUrl },
      })
      expect(res.status(), await res.text()).toBe(200)
      const { id } = (await res.json()) as { id: string | number }
      return { id: String(id), slug }
    })
  },
  findUser: async ({ db }, use) => {
    await use(async (email) => {
      const [user] = await db.select({ id: users.id, email: users.email }).from(users).where(eq(users.email, email))
      return user
    })
  },
  grantPlatformAdmin: async ({ db }, use) => {
    await use(async (email) => {
      const granted = await db
        .update(users)
        .set({ role: platformRoleSchema.enum.admin })
        .where(eq(users.email, email))
        .returning({ id: users.id })
      expect(granted, `no user ${email} to make a platform admin`).toHaveLength(1)
    })
  },
  verifyEmail: async ({ request }, use) => {
    await use(async (email, via = request) => {
      const { url } = await waitForMail('verification', email)
      // Not followed: the link redirects to its `callbackURL`, and the cookie is what matters here.
      const verified = await via.get(url, { maxRedirects: 0 })
      expect(verified.status(), await verified.text()).toBe(302)
      const cookies = verified.headersArray().filter(({ name }) => name.toLowerCase() === 'set-cookie')
      expect(cookies.map(({ value }) => value).join('\n')).toContain('better-auth.session_token=')
    })
  },
  signUpThroughApi: async ({ env, request, findUser, verifyEmail }, use) => {
    await use(async (account, via = request, { verify = true } = {}) => {
      const signUp = await via.post(`${env.apiUrl}/api/auth/sign-up/email`, { data: account, headers: fromWeb(env) })
      expect(signUp.status(), await signUp.text()).toBe(200)
      expect(await findUser(account.email), `the api on ${env.apiUrl} did not write to ${env.databaseName}`).toEqual(
        expect.objectContaining({ email: account.email }),
      )
      if (verify) await verifyEmail(account.email, via)
    })
  },
})

export { expect }
