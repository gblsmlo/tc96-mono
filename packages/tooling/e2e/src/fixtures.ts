import { test as base, expect, type APIRequestContext, type Page } from '@playwright/test'
import type { Database } from '@tc96/database'
import { members, organizations, users } from '@tc96/database/schemas'
import { and, eq, like, notExists } from 'drizzle-orm'
import { openE2eDatabase } from './e2e-database'
import { readE2eEnv, type E2eEnv } from './env'

/** A fresh address per call, so two tests never fight over one row. */
export const uniqueEmail = () => `e2e+${crypto.randomUUID()}@example.com`

/**
 * Waits until every Astro island of the page has hydrated (Astro drops the `ssr` attribute then): a click before that
 * submits the server-rendered form natively instead of through React.
 */
export const hydrated = (page: Page) => expect(page.locator('astro-island[ssr]')).toHaveCount(0)

type StoredUser = { id: number; email: string }

/** The slug prefix of every organization `createOrganization` makes, so `cleanupUser` finds the orphans. */
const E2E_SLUG = 'e2e-'

type TestFixtures = {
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
})

export { expect }
