import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { testPasswordHasher } from '@tc96/auth/testing'
import { records } from '@tc96/database/schemas'
import {
  SEED_OWNER_EMAIL,
  SEED_PASSWORD,
  seedAgenda,
  seedDocuments,
  seedLinks,
  seedNotes,
  seedSavedViews,
  seedTags,
  seedTasks,
  seedUsers,
  seedWorkspace,
} from '@tc96/database/seeds'
import { createTestDb } from '@tc96/database/testing'
import { asc, eq } from 'drizzle-orm'
import { type Caller, createCaller } from './caller'
import { createTestAuth, TEST_WEB_URL } from './test-auth'

// What could go wrong: a domain's seed is not wired into `db:seed`, or writes rows its own door cannot read, so a fork
// opens the admin on an empty baseline. The run.ts order is replayed on PGlite and the seeded owner reads every domain
// through the whole api (real Better Auth; the seeds hash with the fast test hasher, since scrypt costs seconds under load and the auth
// package's seed tests prove the default scrypt hash signs in).

let db: Awaited<ReturnType<typeof createTestDb>>
let call: Caller
let cookie: string
let firstTaskId: number

beforeAll(async () => {
  db = await createTestDb()
  const hashPassword = (password: string) => testPasswordHasher.hash(password)
  await seedUsers(db, 20, { hashPassword })
  const workspace = await seedWorkspace(db, { hashPassword })
  await seedAgenda(db, workspace)
  await seedNotes(db, workspace)
  await seedTags(db, workspace.organizationId)
  await seedTasks(db, workspace)
  await seedDocuments(db)
  await seedLinks(db, workspace)
  await seedSavedViews(db, workspace)

  const auth = createTestAuth(db)
  call = createCaller({ db, auth, storage: null })
  const res = await call({
    method: 'POST',
    path: '/api/auth/sign-in/email',
    body: { email: SEED_OWNER_EMAIL, password: SEED_PASSWORD },
    origin: TEST_WEB_URL,
  })
  expect(res.status).toBe(200)
  cookie = res.headers
    .getSetCookie()
    .map((entry) => entry.split(';')[0])
    .join('; ')

  const [task] = await db
    .select({ id: records.id })
    .from(records)
    .where(eq(records.type, 'task'))
    .orderBy(asc(records.id))
    .limit(1)
  firstTaskId = task?.id ?? 0
})
afterAll(() => db.$client.close())

const get = (path: string) => call({ method: 'GET', path, cookie })
const rows = (body: unknown): unknown[] => {
  if (Array.isArray(body)) return body
  const { items } = body as { items?: unknown[] }
  return items ?? []
}

describe('the seeded baseline', () => {
  test('C164: the seeded owner signs in, `current` is ready, and every domain lists at least one row', async () => {
    const current = await get('/workspaces/current')
    expect(current.status).toBe(200)
    expect(current.body).toMatchObject({ status: 'ready' })

    const window = 'from=2000-01-01T00:00:00.000Z&to=2100-01-01T00:00:00.000Z'
    const lists: Record<string, string> = {
      tasks: '/tasks',
      agenda: `/agenda?${window}`,
      notes: '/notes',
      documents: `/documents?recordType=task&recordId=${firstTaskId}`,
      tags: '/tags',
      links: `/records/task/${firstTaskId}/links`,
      'saved views': '/saved-views?collection=task',
    }
    for (const [domain, path] of Object.entries(lists)) {
      const res = await get(path)
      expect(res.status, `${domain}: ${path}`).toBe(200)
      expect(rows(res.body).length, domain).toBeGreaterThanOrEqual(1)
    }
  })
})
