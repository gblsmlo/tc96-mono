import { boolean, integer, text } from 'drizzle-orm/pg-core'
import { createInsertSchema, createSelectSchema, createUpdateSchema } from 'drizzle-zod'
import { timestamps } from './columns'
import { tenantTable } from './tenancy'

// Owned by one organization: tenantTable adds organizationId, its index and the RLS policy. The FORCE comes from the
// custom migration `tasks_force_rls`, which drizzle-kit does not write.
export const tasks = tenantTable('tasks', {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  title: text().notNull(),
  completed: boolean().notNull().default(false),
  ...timestamps,
})

// The table as Zod, with no business rule: the core contract narrows these and adds the rules.
export const taskSelectSchema = createSelectSchema(tasks)
export const taskInsertSchema = createInsertSchema(tasks)
export const taskUpdateSchema = createUpdateSchema(tasks)
