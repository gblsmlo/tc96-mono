import { hashPassword as defaultHashPassword } from 'better-auth/crypto'
import type { Database } from '../clients/postgres'
import { accounts, members, organizations, users } from '../schemas'
import { SEED_PASSWORD } from './users'

/** The development workspace: its owner signs in with `SEED_OWNER_EMAIL` and `SEED_PASSWORD`. */
export const SEED_WORKSPACE = { name: 'Estúdio Exemplo', slug: 'estudio-exemplo' } as const
export const SEED_OWNER_EMAIL = 'dono@estudio-exemplo.test'

const people = [
  { key: 'owner', name: 'Marina Souza', email: SEED_OWNER_EMAIL, role: 'owner', archived: false },
  { key: 'admin', name: 'Carlos Lima', email: 'admin@estudio-exemplo.test', role: 'admin', archived: false },
  { key: 'member', name: 'Beatriz Costa', email: 'membro@estudio-exemplo.test', role: 'member', archived: false },
  { key: 'archived', name: 'Rafael Alves', email: 'arquivado@estudio-exemplo.test', role: 'member', archived: true },
] as const

export type SeededWorkspace = {
  organizationId: number
  slug: string
  ownerId: number
  adminId: number
  memberId: number
  archivedId: number
}

// One workspace with an owner, an admin, a member and an archived member, each with the credential account a
// sign-up writes, so the owner can sign in. No domain catalog and no record is seeded (AC-52). The core
// package tests the rows against its contract.
//
// `hashPassword` defaults to Better Auth's, so `db:seed` is unchanged; a test passes a fast one, since scrypt costs
// seconds under load and this package imports no core package.
export async function seedWorkspace(
  db: Database,
  { hashPassword = defaultHashPassword }: { hashPassword?: (password: string) => Promise<string> } = {},
): Promise<SeededWorkspace> {
  const [organization] = await db.insert(organizations).values(SEED_WORKSPACE).returning({ id: organizations.id })
  if (!organization) throw new Error('seed: workspace not created')

  const password = await hashPassword(SEED_PASSWORD)
  const archivedAt = new Date()
  const ids: Record<string, number> = {}
  for (const { key, name, email, role, archived } of people) {
    const [user] = await db.insert(users).values({ name, email }).returning({ id: users.id })
    if (!user) throw new Error(`seed: user ${email} not created`)
    await db
      .insert(accounts)
      .values({ userId: user.id, accountId: String(user.id), providerId: 'credential', password })
    await db
      .insert(members)
      .values({ organizationId: organization.id, userId: user.id, role, archivedAt: archived ? archivedAt : null })
    ids[key] = user.id
  }
  return {
    organizationId: organization.id,
    slug: SEED_WORKSPACE.slug,
    ownerId: ids.owner as number,
    adminId: ids.admin as number,
    memberId: ids.member as number,
    archivedId: ids.archived as number,
  }
}
