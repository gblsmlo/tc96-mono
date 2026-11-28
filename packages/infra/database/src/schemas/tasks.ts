import { boolean, integer, text } from 'drizzle-orm/pg-core'
import { timestamps } from './columns'
import { tenantTable } from './tenancy'

// Owned by one organization: tenantTable adds organizationId, its index and the RLS policy. The FORCE comes from the
// custom migration `tasks_force_rls`, which drizzle-kit does not write. The contract of what a task is lives in
// @tc96/tasks, by hand (ADR-0011); test/contracts.test.ts fails when the two drift apart.
export const tasks = tenantTable('tasks', {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  title: text().notNull(),
  completed: boolean().notNull().default(false),
  ...timestamps,
})
