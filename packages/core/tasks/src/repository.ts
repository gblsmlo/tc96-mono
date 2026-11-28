import type { Database } from '@tc96/database'
import { tasks } from '@tc96/database/schemas'
import { and, asc, eq, getTableColumns } from 'drizzle-orm'
import { type CreateTaskBody, type ListTasksQuery, type UpdateTaskBody, taskResponse } from './contract'

// Every function takes `(db, input)` and returns an expected outcome as a value (`undefined` for a task the
// organization does not own), never as an exception. Queries read only the columns of `taskResponse`: a caller may
// hand the result straight to a browser.
//
// `tasks` is a tenant table: every function takes the `organizationId` of the session and filters by it, and the
// caller runs it inside `withOrganization(db, organizationId, (tx) => ...)` of `@tc96/database`, so the RLS policy is
// the second line. A task of another organization is `undefined`, as one that does not exist, so its existence never
// leaks.

const tableColumns = getTableColumns(tasks)
const publicTaskColumns = Object.fromEntries(
  Object.keys(taskResponse.shape).map((key) => [key, tableColumns[key as keyof typeof tableColumns]]),
) as Pick<typeof tableColumns, keyof typeof taskResponse.shape>

/** The active organization of the session, as a number. */
export type TaskScope = { organizationId: number }

const ownedBy = (organizationId: number) => eq(tasks.organizationId, organizationId)

export type CreateTaskInput = TaskScope & { task: CreateTaskBody }

/** Creates a task of the organization, not completed. */
export async function createTask(db: Database, { task, organizationId }: CreateTaskInput) {
  const [created] = await db.insert(tasks).values({ title: task.title, organizationId }).returning(publicTaskColumns)
  if (!created) throw new Error('insert into tasks returned no row')
  return created
}

/** One page of the organization's tasks, oldest first. */
export async function listTasks(db: Database, { organizationId, limit, offset }: TaskScope & ListTasksQuery) {
  const scoped = ownedBy(organizationId)
  const [items, total] = await Promise.all([
    db.select(publicTaskColumns).from(tasks).where(scoped).orderBy(asc(tasks.id)).limit(limit).offset(offset),
    db.$count(tasks, scoped),
  ])
  return { items, total, hasMore: offset + items.length < total }
}

export type UpdateTaskInput = TaskScope & { id: number; patch: UpdateTaskBody }

/**
 * Changes the title, the completed flag, or both. `undefined` for an unknown id and for a task of another
 * organization, which is left untouched.
 */
export async function updateTask(db: Database, { id, organizationId, patch }: UpdateTaskInput) {
  // The columns are named, never `.set(patch)`: a key the type does not allow is not written, and an absent one is
  // left as it is. `updatedAt` moves by its `$onUpdate`.
  const [task] = await db
    .update(tasks)
    .set({ title: patch.title, completed: patch.completed })
    .where(and(eq(tasks.id, id), ownedBy(organizationId)))
    .returning(publicTaskColumns)
  return task
}
