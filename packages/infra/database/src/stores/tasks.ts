import type { Task, TasksGateway } from '@tc96/tasks'
import { and, asc, eq } from 'drizzle-orm'
import type { PgColumn } from 'drizzle-orm/pg-core'
import type { Database } from '../clients/postgres'
import { withOrganization } from '../organization-scope'
import { tasks } from '../schemas'

// The tasks store: the SQL behind the `TasksGateway` port of @tc96/tasks (ADR-0011). `tasks` is a tenant table, so
// every call runs inside `withOrganization(db, organizationId, ...)`, and the RLS policy sees only that organization;
// the queries filter by it too, the first line. The domain never learns about either.

// The columns of `Task`, named: `satisfies` fails the typecheck on a key missing from the contract or one it does not
// have. `organizationId` stays out, as the contract decides.
const publicTaskColumns = {
  id: tasks.id,
  title: tasks.title,
  completed: tasks.completed,
  createdAt: tasks.createdAt,
  updatedAt: tasks.updatedAt,
} satisfies Record<keyof Task, PgColumn>

const ownedBy = (organizationId: number) => eq(tasks.organizationId, organizationId)

/** The tasks gateway on `db`. Opens nothing: the composition root passes the database it opened. */
export function createTaskStore(db: Database): TasksGateway {
  return {
    create: ({ task, organizationId }) =>
      withOrganization(db, organizationId, async (tx) => {
        const [created] = await tx
          .insert(tasks)
          .values({ title: task.title, organizationId })
          .returning(publicTaskColumns)
        if (!created) throw new Error('insert into tasks returned no row')
        return created
      }),

    list: ({ organizationId, limit, offset }) =>
      withOrganization(db, organizationId, async (tx) => {
        const scoped = ownedBy(organizationId)
        const [items, total] = await Promise.all([
          tx.select(publicTaskColumns).from(tasks).where(scoped).orderBy(asc(tasks.id)).limit(limit).offset(offset),
          tx.$count(tasks, scoped),
        ])
        return { items, total }
      }),

    find: ({ id, organizationId }) =>
      withOrganization(db, organizationId, async (tx) => {
        const [task] = await tx
          .select(publicTaskColumns)
          .from(tasks)
          .where(and(eq(tasks.id, id), ownedBy(organizationId)))
        return task
      }),

    update: ({ id, organizationId, changes }) =>
      withOrganization(db, organizationId, async (tx) => {
        // The columns are named: an absent change is left as it is. `updatedAt` moves by its `$onUpdate`.
        const [task] = await tx
          .update(tasks)
          .set({ title: changes.title, completed: changes.completed })
          .where(and(eq(tasks.id, id), ownedBy(organizationId)))
          .returning(publicTaskColumns)
        return task
      }),
  }
}
