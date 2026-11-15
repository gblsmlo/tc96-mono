import { test as base, expect, type Page } from '@playwright/test'
import { createDb, type Database } from '@tc96/database'
import { users } from '@tc96/database/schemas'
import { eq } from 'drizzle-orm'
import { assertE2eDatabase } from './database-guard'
import { readE2eEnv, type E2eEnv } from './env'

/** A fresh address per call, so two tests never fight over one row. */
export const uniqueEmail = () => `e2e+${crypto.randomUUID()}@example.com`

/**
 * Waits until every Astro island of the page has hydrated (Astro drops the `ssr` attribute then): a click before that
 * submits the server-rendered form natively instead of through React.
 */
export const hydrated = (page: Page) => expect(page.locator('astro-island[ssr]')).toHaveCount(0)

type StoredUser = { id: number; email: string }

type TestFixtures = {
  /** Deletes the user with that email, if any (sessions, accounts and memberships go with it, by cascade). */
  cleanupUser: (email: string) => Promise<void>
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
      const db = createDb(env.E2E_DATABASE_URL)
      // No spec deletes anything before the server confirms which database this connection reached.
      await assertE2eDatabase(db.$client, env.databaseName)
      await use(db)
      await db.$client.close()
    },
    { scope: 'worker' },
  ],
  cleanupUser: async ({ db }, use) => {
    await use(async (email) => {
      await db.delete(users).where(eq(users.email, email))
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
