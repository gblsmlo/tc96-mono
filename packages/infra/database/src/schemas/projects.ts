import { integer, pgTable, text } from 'drizzle-orm/pg-core'
import { organizations } from './auth'

export const projects = pgTable('projects', {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  organizationId: integer()
    .notNull()
    .references(() => organizations.id, { onDelete: 'cascade' }),
  name: text().notNull(),
})
