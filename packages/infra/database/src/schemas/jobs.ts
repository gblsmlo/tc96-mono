import { sql } from 'drizzle-orm'
import { index, integer, jsonb, pgEnum, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core'
import { createInsertSchema, createSelectSchema } from 'drizzle-zod'
import { tenantTable } from './tenancy'
import { users } from './users'

export const jobState = pgEnum('job_state', ['queued', 'running', 'done', 'failed', 'dead'])

export const jobs = tenantTable(
  'jobs',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    kind: text().notNull(),
    payload: jsonb().$type<unknown>().notNull(),
    state: jobState().notNull().default('queued'),
    dedupeKey: text(),
    attempts: integer().notNull().default(0),
    runAfter: timestamp({ withTimezone: true }).notNull().defaultNow(),
    leaseUntil: timestamp({ withTimezone: true }),
    lastError: text(),
    result: jsonb().$type<unknown>(),
    createdByUserId: integer().references(() => users.id, { onDelete: 'set null' }),
    startedAt: timestamp({ withTimezone: true }),
    finishedAt: timestamp({ withTimezone: true }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    // `failed` waits for its retry, so it holds its key too: the claim cannot then collide with a newer job.
    uniqueIndex('jobs_live_dedupe_key_idx')
      .on(table.organizationId, table.dedupeKey)
      .where(sql`${table.state} in ('queued', 'running', 'failed')`),
    index('jobs_organization_state_run_after_idx').on(table.organizationId, table.state, table.runAfter),
    index('jobs_created_by_idx').on(table.createdByUserId),
  ],
)

export const jobSelectSchema = createSelectSchema(jobs)
export const jobInsertSchema = createInsertSchema(jobs)
