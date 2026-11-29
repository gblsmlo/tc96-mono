import type { Database } from '@tc96/database'
import { organizations, users } from '@tc96/database/schemas'

export async function createUser(db: Database, email = 'ada@example.com') {
  const [user] = await db.insert(users).values({ name: 'Ada Lovelace', email }).returning({ id: users.id })
  if (!user) throw new Error(`setup: user ${email}`)
  return user.id
}

export async function createOrganization(db: Database, slug: string) {
  const [organization] = await db.insert(organizations).values({ name: slug, slug }).returning({ id: organizations.id })
  if (!organization) throw new Error(`setup: organization ${slug}`)
  return organization.id
}
