import { afterAll, afterEach, beforeAll, describe, expect, test } from 'bun:test'
import { sql } from 'drizzle-orm'
import { assertRowLevelSecurityApplies, findRowLevelSecurityBypasses } from '../src'
import { APP_ROLE } from '../src/schemas/tenancy'
import { createTestDb, type TestDb } from '../src/testing'

// PGlite always authenticates as the superuser `postgres`. `set session authorization` stands in for a connection that
// authenticated as another role (it sets `session_user` and `current_user`); `set role` on top of it is a `role`
// startup option or a `SET ROLE` on that connection (it sets only `current_user`).

let db: TestDb
beforeAll(async () => {
  db = await createTestDb()
  await db.$client.exec(`
    create role w5_api login in role ${APP_ROLE};
    create role w5_bypass login bypassrls in role ${APP_ROLE};
    create role w5_owner nologin;
    create role w5_owner_member login in role ${APP_ROLE}, w5_owner;
    create role w5_bypass_member login in role ${APP_ROLE}, w5_bypass;
    create role w5_noinherit_owner login noinherit in role ${APP_ROLE}, w5_owner;
    create role w5_noinherit_bypass login noinherit in role ${APP_ROLE}, w5_bypass;
    alter table tasks owner to w5_owner;
  `)
})
afterEach(async () => {
  await db.execute(sql.raw('reset session authorization'))
  await db.execute(sql.raw('reset role'))
})
afterAll(() => db.$client.close())

const authenticatedAs = (role: string) => db.execute(sql.raw(`set session authorization ${role}`))
const actingAs = (role: string) => db.execute(sql.raw(`set role ${role}`))

describe('the role the api connects as', () => {
  test('refuses a superuser', async () => {
    expect(await findRowLevelSecurityBypasses(db)).toEqual(['postgres is a superuser'])
  })

  test('refuses a connection that authenticated as a superuser and acts as the application role', async () => {
    await actingAs(APP_ROLE)
    expect(await findRowLevelSecurityBypasses(db)).toEqual([
      'postgres, the role the connection authenticated as, is a superuser',
    ])
  })

  test('refuses a connection that authenticated with BYPASSRLS and acts as the application role', async () => {
    await authenticatedAs('w5_bypass')
    await actingAs(APP_ROLE)
    expect(await findRowLevelSecurityBypasses(db)).toEqual([
      'w5_bypass, the role the connection authenticated as, has BYPASSRLS',
    ])
  })

  test('refuses a role with BYPASSRLS', async () => {
    await authenticatedAs('w5_bypass')
    expect(await findRowLevelSecurityBypasses(db)).toEqual(['w5_bypass has BYPASSRLS'])
  })

  test('refuses the owner of a tenant table', async () => {
    await authenticatedAs('w5_owner')
    expect(await findRowLevelSecurityBypasses(db)).toEqual(['w5_owner owns the tenant tables tasks'])
  })

  test('refuses a member of the owner of a tenant table', async () => {
    await authenticatedAs('w5_owner_member')
    expect(await findRowLevelSecurityBypasses(db)).toEqual([
      'w5_owner_member is a member of w5_owner, which owns the tenant tables tasks',
    ])
  })

  test('refuses a member of a role with BYPASSRLS', async () => {
    await authenticatedAs('w5_bypass_member')
    expect(await findRowLevelSecurityBypasses(db)).toEqual([
      'w5_bypass_member is a member of w5_bypass, which has BYPASSRLS',
    ])
  })

  // NOINHERIT: the member holds none of the role's privileges until it runs SET ROLE, which it still can.
  test('refuses a NOINHERIT member of the owner of a tenant table', async () => {
    await authenticatedAs('w5_noinherit_owner')
    expect(await findRowLevelSecurityBypasses(db)).toEqual([
      'w5_noinherit_owner is a member of w5_owner, which owns the tenant tables tasks',
    ])
  })

  test('refuses a NOINHERIT member of a role with BYPASSRLS', async () => {
    await authenticatedAs('w5_noinherit_bypass')
    expect(await findRowLevelSecurityBypasses(db)).toEqual([
      'w5_noinherit_bypass is a member of w5_bypass, which has BYPASSRLS',
    ])
  })

  test('accepts the application role', async () => {
    await authenticatedAs(APP_ROLE)
    expect(await findRowLevelSecurityBypasses(db)).toEqual([])
  })

  test('accepts a login role that inherits the application role, as tc96_api does', async () => {
    await authenticatedAs('w5_api')
    expect(await findRowLevelSecurityBypasses(db)).toEqual([])
    expect(await assertRowLevelSecurityApplies(db)).toBeUndefined()
  })

  test('the boot assertion throws with the reason', async () => {
    await authenticatedAs('w5_bypass')
    await expect(assertRowLevelSecurityApplies(db)).rejects.toThrow(
      'Refusing to start: row level security does not apply to the database role (w5_bypass has BYPASSRLS)',
    )
  })
})
