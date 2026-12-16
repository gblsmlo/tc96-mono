import { afterAll, afterEach, beforeAll, describe, expect, test } from 'bun:test'
import { sql } from 'drizzle-orm'
import { assertRowLevelSecurityApplies, findRowLevelSecurityBypasses } from '../src'
import { APP_ROLE } from '../src/schemas/tenancy'
import { createTestDb, type TestDb } from '../src/testing'

// PGlite always runs its session as the superuser `postgres`, so each case below takes its role with `set role`: the
// guard reads `current_user`, the role the queries run as and row level security is checked against.

let db: TestDb
beforeAll(async () => {
  db = await createTestDb()
  await db.$client.exec(`
      create role w5_api login in role ${APP_ROLE};
      create role w5_bypass login bypassrls in role ${APP_ROLE};
      create role w5_owner nologin;
      create role w5_owner_member login in role ${APP_ROLE}, w5_owner;
      create role w5_bypass_member login in role ${APP_ROLE}, w5_bypass;
      alter table tasks owner to w5_owner;
    `)
})
afterEach(() => db.execute(sql.raw('reset role')))
afterAll(() => db.$client.close())

const as = (role: string) => db.execute(sql.raw(`set role ${role}`))

describe('the role the api connects as', () => {
  test('refuses a superuser', async () => {
    expect(await findRowLevelSecurityBypasses(db)).toEqual(['postgres is a superuser'])
  })

  test('refuses a role with BYPASSRLS', async () => {
    await as('w5_bypass')
    expect(await findRowLevelSecurityBypasses(db)).toEqual(['w5_bypass has BYPASSRLS'])
  })

  test('refuses the owner of a tenant table', async () => {
    await as('w5_owner')
    expect(await findRowLevelSecurityBypasses(db)).toEqual(['w5_owner owns the tenant tables tasks'])
  })

  test('refuses a role that can SET ROLE to the owner of a tenant table', async () => {
    await as('w5_owner_member')
    expect(await findRowLevelSecurityBypasses(db)).toEqual([
      'w5_owner_member can SET ROLE to w5_owner, which owns the tenant tables tasks',
    ])
  })

  test('refuses a role that can SET ROLE to a role with BYPASSRLS', async () => {
    await as('w5_bypass_member')
    expect(await findRowLevelSecurityBypasses(db)).toEqual([
      'w5_bypass_member can SET ROLE to w5_bypass, which has BYPASSRLS',
    ])
  })

  test('accepts the application role', async () => {
    await as(APP_ROLE)
    expect(await findRowLevelSecurityBypasses(db)).toEqual([])
  })

  test('accepts a login role that inherits the application role, as tc96_api does', async () => {
    await as('w5_api')
    expect(await findRowLevelSecurityBypasses(db)).toEqual([])
    expect(await assertRowLevelSecurityApplies(db)).toBeUndefined()
  })

  test('the boot assertion throws with the reason', async () => {
    await as('w5_bypass')
    await expect(assertRowLevelSecurityApplies(db)).rejects.toThrow(
      'Refusing to start: row level security does not apply to the database role (w5_bypass has BYPASSRLS)',
    )
  })
})
