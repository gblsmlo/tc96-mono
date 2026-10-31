import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import type { Database } from '@tc96/database'
import { members, organizations, users } from '@tc96/database/schemas'
import { createPostgresTestDb, seedWorkspaces } from '@tc96/database/testing'
import { and, eq } from 'drizzle-orm'
import { archiveMember, createWorkspace, updateMemberRole } from '../src'

// The locks on a real Postgres through Bun SQL (several connections): PGlite has one, so it cannot race.
// `bun run test:pg` sets the URL; without it the file is skipped.

const url = process.env.TEST_POSTGRES_URL

describe.skipIf(!url)('workspaces on PostgreSQL (Bun SQL)', () => {
  let db: Database
  let drop: () => Promise<void>
  beforeAll(async () => {
    ;({ db, drop } = await createPostgresTestDb(url as string))
  })
  afterAll(() => drop())

  test('C28: concurrent creates by one user leave one workspace and one membership', async () => {
    const [user] = await db.insert(users).values({ name: 'Ana', email: 'ana@example.com' }).returning()
    if (!user) throw new Error('setup: user')
    const results = await Promise.all(
      Array.from({ length: 8 }, (_, i) =>
        createWorkspace(db, { userId: user.id, name: `Estúdio ${i}`, slug: `estudio-${i}` }),
      ),
    )
    expect(results.filter((r) => typeof r === 'object')).toHaveLength(1)
    expect(results.filter((r) => r === 'already-has-workspace')).toHaveLength(7)
    expect(await db.$count(members, eq(members.userId, user.id))).toBe(1)
    expect(await db.$count(organizations)).toBe(1)
  })

  test('C28: two users racing for one slug leave one workspace and slug-taken for the other', async () => {
    const rows = await db
      .insert(users)
      .values([
        { name: 'Bia', email: 'bia@example.com' },
        { name: 'Caio', email: 'caio@example.com' },
      ])
      .returning()
    const results = await Promise.all(
      rows.map((u) => createWorkspace(db, { userId: u.id, name: 'Mesmo', slug: 'mesmo' })),
    )
    expect(results.filter((r) => r === 'slug-taken')).toHaveLength(1)
    expect(await db.$count(organizations, eq(organizations.slug, 'mesmo'))).toBe(1)
    expect(
      await db.$count(
        members,
        eq(
          members.organizationId,
          (await db.select().from(organizations).where(eq(organizations.slug, 'mesmo')))[0]?.id ?? 0,
        ),
      ),
    ).toBe(1)
  })

  test('C31: two owners lowering and archiving each other at once leave one active owner', async () => {
    const { a } = await seedWorkspaces(db)
    const idOf = async (userId: number) => {
      const [row] = await db
        .select({ id: members.id })
        .from(members)
        .where(and(eq(members.organizationId, a.organizationId), eq(members.userId, userId)))
      return row?.id ?? 0
    }
    const first = await idOf(a.ownerId)
    const second = await idOf(a.secondOwnerId)
    const results = await Promise.all([
      updateMemberRole(
        db,
        { organizationId: a.organizationId, userId: a.ownerId },
        { actorRole: 'owner', memberId: second, role: 'member' },
      ),
      archiveMember(
        db,
        { organizationId: a.organizationId, userId: a.secondOwnerId },
        { actorRole: 'owner', memberId: first },
      ),
    ])
    const active = await db
      .select()
      .from(members)
      .where(and(eq(members.organizationId, a.organizationId), eq(members.role, 'owner')))
    expect(active.filter((m) => m.archivedAt === null).length).toBeGreaterThanOrEqual(1)
    expect(results.filter((r) => r === 'last-owner').length + results.filter((r) => typeof r === 'object').length).toBe(
      2,
    )
  })
})
