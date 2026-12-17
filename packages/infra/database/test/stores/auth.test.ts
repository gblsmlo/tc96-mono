import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { sql } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/pglite'
import * as schema from '../../src/schemas'
import { signInAttempts } from '../../src/schemas'
import { APP_ROLE } from '../../src/schemas/tenancy'
import { createSignInAttemptStore } from '../../src/stores'
import { createTestDb } from '../../src/testing'

// The failed sign-ins store on an in-memory PostgreSQL (PGlite), as the application role: the grants the api runs
// with are the ones under test. The window is the caller's (15 minutes in `@tc96/auth-config`); here it is any date.

const MINUTE = 60 * 1000
const now = new Date('2026-12-16T12:00:00Z')
const ago = (minutes: number) => new Date(now.getTime() - minutes * MINUTE)

let db: Awaited<ReturnType<typeof createTestDb>>
beforeAll(async () => {
  db = await createTestDb({ role: APP_ROLE })
})
beforeEach(async () => {
  await db.delete(signInAttempts)
})
afterAll(() => db.$client.close())

describe('createSignInAttemptStore', () => {
  test('counts only the failures of the email since the date given, the date included', async () => {
    const store = createSignInAttemptStore(db)
    await store.recordFailure('ana@x.com', ago(16), ago(60))
    await store.recordFailure('ana@x.com', ago(15), ago(60))
    await store.recordFailure('ana@x.com', ago(1), ago(60))
    await store.recordFailure('bia@x.com', ago(1), ago(60))

    expect(await store.countFailuresSince('ana@x.com', ago(15))).toBe(2)
    expect(await store.countFailuresSince('bia@x.com', ago(15))).toBe(1)
    expect(await store.countFailuresSince('caio@x.com', ago(15))).toBe(0)
  })

  test('a failure forgets every row before the date given, whatever its email, and keeps the rest', async () => {
    const store = createSignInAttemptStore(db)
    await store.recordFailure('ana@x.com', ago(40), ago(60))
    await store.recordFailure('bia@x.com', ago(20), ago(60))
    await store.recordFailure('bia@x.com', ago(10), ago(60))

    await store.recordFailure('caio@x.com', now, ago(15))

    const left = await db
      .select({ email: signInAttempts.email, attemptedAt: signInAttempts.attemptedAt })
      .from(signInAttempts)
      .orderBy(signInAttempts.attemptedAt)
    expect(left).toEqual([
      { email: 'bia@x.com', attemptedAt: ago(10) },
      { email: 'caio@x.com', attemptedAt: now },
    ])
  })

  test('a count is one select, and a failure one delete and one insert', async () => {
    const queries: string[] = []
    const logged = drizzle({
      client: db.$client,
      schema,
      casing: 'snake_case',
      logger: { logQuery: (query) => queries.push(query) },
    })
    const store = createSignInAttemptStore(logged)

    await store.countFailuresSince('ana@x.com', ago(15))
    expect(queries).toEqual([expect.stringMatching(/^select count\(\*\) from "sign_in_attempts" where/)])

    queries.length = 0
    await store.recordFailure('ana@x.com', now, ago(15))
    expect(queries).toEqual([
      expect.stringMatching(/^delete from "sign_in_attempts" where "sign_in_attempts"\."attempted_at" < \$1$/),
      expect.stringMatching(/^insert into "sign_in_attempts"/),
    ])
  })

  test('the application role may read, write and delete the table, and nothing more is needed', async () => {
    const [role] = await db.execute<{ role: string }>(sql`select current_user as role`).then((result) => result.rows)
    expect(role?.role).toBe(APP_ROLE)
    const grants = await db.execute<{ privilege_type: string }>(
      sql`select privilege_type from information_schema.role_table_grants
          where table_name = 'sign_in_attempts' and grantee = ${APP_ROLE} order by privilege_type`,
    )
    expect(grants.rows.map((row) => row.privilege_type)).toEqual(['DELETE', 'INSERT', 'SELECT', 'UPDATE'])
  })
})
