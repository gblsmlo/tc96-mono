import type { Database } from '@tc96/database'
import { taskChecklistItems, tasks } from '@tc96/database/schemas'
import type { Scope } from '@tc96/records'
import { and, asc, eq, getTableColumns, sql } from 'drizzle-orm'
import type { ChecklistItemBody, ChecklistItemPatchBody, ChecklistItemResponse } from './contract'
import { canChangeTask, getTask } from './repository'

// The checklist follows its task: whoever reads the task reads its checklist, and only its creator and assignee
// change it (AC-29, AC-25). Every statement carries `scope.organizationId`, so an item of another task or workspace is
// 'not-found' (ADR-0001 §3). Items keep the order they were added; there is no reordering. Expected outcomes are
// values, never throws. Checklist changes stay out of the activity trail.

export const MAX_CHECKLIST_ITEMS = 100

const { organizationId: _workspaceKey, ...itemColumns } = getTableColumns(taskChecklistItems)

type ItemRef = { taskId: number; itemId: number }

const itemWhere = (scope: Scope, { taskId, itemId }: ItemRef) =>
  and(
    eq(taskChecklistItems.id, itemId),
    eq(taskChecklistItems.taskId, taskId),
    eq(taskChecklistItems.organizationId, scope.organizationId),
  )

export async function listChecklist(
  db: Database,
  scope: Scope,
  taskId: number,
): Promise<ChecklistItemResponse[] | 'not-found'> {
  if ((await getTask(db, scope, taskId)) === 'not-found') return 'not-found'
  return db
    .select(itemColumns)
    .from(taskChecklistItems)
    .where(and(eq(taskChecklistItems.taskId, taskId), eq(taskChecklistItems.organizationId, scope.organizationId)))
    .orderBy(asc(taskChecklistItems.position), asc(taskChecklistItems.id))
}

export async function addChecklistItem(
  db: Database,
  scope: Scope,
  taskId: number,
  body: ChecklistItemBody,
): Promise<ChecklistItemResponse | 'not-found' | 'forbidden' | 'checklist-full'> {
  const allowed = await canChangeTask(db, scope, taskId)
  if (allowed !== 'yes') return allowed
  return db.transaction(async (tx) => {
    // The task row, locked: two adds to one checklist never read the same count.
    const locked = await tx
      .select({ id: tasks.id })
      .from(tasks)
      .where(and(eq(tasks.id, taskId), eq(tasks.organizationId, scope.organizationId)))
      .for('update')
    if (locked.length === 0) return 'not-found' as const
    const [last] = await tx
      .select({
        position: sql<number>`coalesce(max(${taskChecklistItems.position}), -1)`,
        count: sql<number>`count(*)::int`,
      })
      .from(taskChecklistItems)
      .where(and(eq(taskChecklistItems.taskId, taskId), eq(taskChecklistItems.organizationId, scope.organizationId)))
    if ((last?.count ?? 0) >= MAX_CHECKLIST_ITEMS) return 'checklist-full' as const
    const [created] = await tx
      .insert(taskChecklistItems)
      .values({
        organizationId: scope.organizationId,
        taskId,
        title: body.title,
        position: Number(last?.position ?? -1) + 1,
      })
      .returning(itemColumns)
    if (!created) throw new Error('checklist: the insert returned no row')
    return created
  })
}

// A PATCH: `undefined` leaves a column. `completed: true` keeps the first instant; `false` clears it.
export async function updateChecklistItem(
  db: Database,
  scope: Scope,
  ref: ItemRef,
  patch: ChecklistItemPatchBody,
): Promise<ChecklistItemResponse | 'not-found' | 'forbidden'> {
  const allowed = await canChangeTask(db, scope, ref.taskId)
  if (allowed !== 'yes') return allowed
  const completedAt =
    patch.completed === undefined
      ? undefined
      : patch.completed
        ? sql`coalesce(${taskChecklistItems.completedAt}, now())`
        : null
  const where = itemWhere(scope, ref)
  const [item] =
    patch.title === undefined && completedAt === undefined
      ? await db.select(itemColumns).from(taskChecklistItems).where(where)
      : await db.update(taskChecklistItems).set({ title: patch.title, completedAt }).where(where).returning(itemColumns)
  return item ?? 'not-found'
}

export async function removeChecklistItem(
  db: Database,
  scope: Scope,
  ref: ItemRef,
): Promise<true | 'not-found' | 'forbidden'> {
  const allowed = await canChangeTask(db, scope, ref.taskId)
  if (allowed !== 'yes') return allowed
  const removed = await db
    .delete(taskChecklistItems)
    .where(itemWhere(scope, ref))
    .returning({ id: taskChecklistItems.id })
  return removed.length > 0 ? true : 'not-found'
}
