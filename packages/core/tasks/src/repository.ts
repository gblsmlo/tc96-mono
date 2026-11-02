import { diffChanges, recordActivity } from '@tc96/activity'
import type { Database } from '@tc96/database'
import { members, recordTags, tasks } from '@tc96/database/schemas'
import { createRecord, type RecordAdapter, type Scope } from '@tc96/records'
import {
  and,
  asc,
  desc,
  eq,
  exists,
  getTableColumns,
  ilike,
  inArray,
  isNotNull,
  isNull,
  or,
  type SQL,
  sql,
} from 'drizzle-orm'
import {
  CREATOR_ONLY_FIELDS,
  type CreateTaskBody,
  createTaskShape,
  updateTaskShape,
  type ListTasksQuery,
  type TaskResponse,
  type UpdateTaskBody,
} from './contract'

// Every function takes `(db, scope, input)` and answers an expected outcome as a value, never a throw. Every
// statement is filtered by `scope.organizationId`, so another workspace's row is 'not-found' (ADR-0001 §3). A task
// is archived, never deleted (AC-27). Recurrence and reminders are stored as columns only (AC-23).

const { organizationId: _workspaceKey, ...responseColumns } = getTableColumns(tasks)

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0]
type TaskRow = typeof tasks.$inferSelect

// The fields an event may name; `completedAt` follows `status`, so it is not one of them.
const TRACKED = [
  'title',
  'body',
  'status',
  'priority',
  'taskType',
  'assigneeUserId',
  'startAt',
  'endAt',
  'isAllDay',
  'recurrenceFrequency',
  'recurrenceInterval',
  'recurrenceUntil',
  'reminderOffsetsMinutes',
  'dueAt',
  'visibility',
  'archivedAt',
] as const satisfies readonly (keyof TaskRow)[]

type Tracked = Pick<TaskRow, (typeof TRACKED)[number]>

// What a new task holds before the body sets anything: the create event names the fields that differ from it.
const BLANK: Tracked = {
  title: '',
  body: null,
  status: 'pending',
  priority: null,
  taskType: 'other',
  assigneeUserId: null,
  startAt: null,
  endAt: null,
  isAllDay: false,
  recurrenceFrequency: null,
  recurrenceInterval: null,
  recurrenceUntil: null,
  reminderOffsetsMinutes: [],
  dueAt: null,
  visibility: 'workspace',
  archivedAt: null,
}

// What the caller may read: the workspace's tasks, and a restricted one only to its creator and assignee (AC-25).
const readableBy = (scope: Scope): SQL | undefined =>
  and(
    eq(tasks.organizationId, scope.organizationId),
    or(
      eq(tasks.visibility, 'workspace'),
      eq(tasks.createdByUserId, scope.userId),
      eq(tasks.assigneeUserId, scope.userId),
    ),
  )

// Only the keys a client may set, as the contract's shapes name them, and only those the input carries: an object that
// skipped the contract cannot write `archivedAt`, `createdByUserId`, `createdAt` or `updatedAt` (AC-26).
function settable<T extends object>(shape: object, input: T): T {
  const source = input as Record<string, unknown>
  return Object.fromEntries(
    Object.keys(shape)
      .filter((key) => source[key] !== undefined)
      .map((key) => [key, source[key]]),
  ) as T
}

const toResponse = ({ organizationId: _omitted, ...row }: TaskRow): TaskResponse => row as TaskResponse

async function isActiveMember(tx: Tx | Database, scope: Scope, userId: number): Promise<boolean> {
  const [row] = await tx
    .select({ id: members.id })
    .from(members)
    .where(
      and(eq(members.organizationId, scope.organizationId), eq(members.userId, userId), isNull(members.archivedAt)),
    )
    .limit(1)
  return row !== undefined
}

// The task and its registry row in one transaction. The assignee is an active member of the workspace (AC-24).
export async function createTask(
  db: Database,
  scope: Scope,
  body: CreateTaskBody,
): Promise<TaskResponse | 'unknown-assignee'> {
  return db.transaction(async (tx) => {
    if (body.assigneeUserId != null && !(await isActiveMember(tx, scope, body.assigneeUserId))) {
      return 'unknown-assignee' as const
    }
    const id = await createRecord(tx, scope, 'task')
    const [row] = await tx
      .insert(tasks)
      .values({
        ...settable(createTaskShape, body),
        id,
        organizationId: scope.organizationId,
        createdByUserId: scope.userId,
        completedAt: body.status === 'completed' ? new Date() : null,
      })
      .returning()
    if (!row) throw new Error('tasks: the insert returned no row')
    await recordActivity(tx, scope, {
      record: { type: 'task', id },
      action: 'created',
      changes: diffChanges<Tracked>(BLANK, row, TRACKED),
    })
    return toResponse(row)
  })
}

export async function getTask(db: Database, scope: Scope, id: number): Promise<TaskResponse | 'not-found'> {
  const [row] = await db
    .select()
    .from(tasks)
    .where(and(eq(tasks.id, id), readableBy(scope)))
  return row ? toResponse(row) : 'not-found'
}

const SORTS = {
  dueAt: sql`${tasks.dueAt} asc nulls last`,
  '-dueAt': sql`${tasks.dueAt} desc nulls last`,
  createdAt: asc(tasks.createdAt),
  '-createdAt': desc(tasks.createdAt),
  title: asc(tasks.title),
  '-title': desc(tasks.title),
} as const

const escapeLike = (text: string) => text.replace(/[\\%_]/g, (char) => `\\${char}`)

// The page and the total of the whole filter. Newest first by default, the id as the last sort key.
export async function listTasks(
  db: Database,
  scope: Scope,
  query: ListTasksQuery,
): Promise<{ items: TaskResponse[]; total: number }> {
  const { archived, tag, status, q, sort, limit, offset } = query
  const where = and(
    readableBy(scope),
    archived === 'exclude' ? isNull(tasks.archivedAt) : archived === 'only' ? isNotNull(tasks.archivedAt) : undefined,
    status ? eq(tasks.status, status) : undefined,
    q ? ilike(tasks.title, `%${escapeLike(q)}%`) : undefined,
    tag
      ? exists(
          db
            .select({ one: sql`1` })
            .from(recordTags)
            .where(
              and(
                eq(recordTags.recordId, tasks.id),
                eq(recordTags.tagId, tag),
                eq(recordTags.organizationId, scope.organizationId),
              ),
            ),
        )
      : undefined,
  )
  const [rows, total] = await Promise.all([
    db
      .select(responseColumns)
      .from(tasks)
      .where(where)
      .orderBy(sort !== undefined && Object.hasOwn(SORTS, sort) ? SORTS[sort] : SORTS['-createdAt'], desc(tasks.id))
      .limit(limit)
      .offset(offset),
    db.$count(tasks, where),
  ])
  return { items: rows as TaskResponse[], total }
}

type Writer = 'creator' | 'assignee'

// The task for a write, locked for the rest of the transaction so two writers cannot both pass the same check.
// A task the caller cannot read is 'not-found'; one they read but may not change is 'forbidden' (AC-25).
async function lockForWrite(
  tx: Tx,
  scope: Scope,
  id: number,
): Promise<{ row: TaskRow; writer: Writer } | 'not-found' | 'forbidden'> {
  const [row] = await tx
    .select()
    .from(tasks)
    .where(and(eq(tasks.id, id), readableBy(scope)))
    .for('update')
  if (!row) return 'not-found'
  if (row.createdByUserId === scope.userId) return { row, writer: 'creator' }
  if (row.assigneeUserId === scope.userId) return { row, writer: 'assignee' }
  return 'forbidden'
}

// For the checklist: the same writers as the task itself.
export async function canChangeTask(
  db: Database,
  scope: Scope,
  id: number,
): Promise<'yes' | 'forbidden' | 'not-found'> {
  const [row] = await db
    .select({ createdByUserId: tasks.createdByUserId, assigneeUserId: tasks.assigneeUserId })
    .from(tasks)
    .where(and(eq(tasks.id, id), readableBy(scope)))
  if (!row) return 'not-found'
  return row.createdByUserId === scope.userId || row.assigneeUserId === scope.userId ? 'yes' : 'forbidden'
}

// Writes `values` on a locked row and records the event with the fields that really changed. Nothing changed, no
// event (AC-38).
async function change(
  tx: Tx,
  scope: Scope,
  row: TaskRow,
  values: Partial<typeof tasks.$inferInsert>,
  action: string,
): Promise<TaskResponse> {
  const [updated] = await tx
    .update(tasks)
    .set(values)
    .where(and(eq(tasks.id, row.id), eq(tasks.organizationId, scope.organizationId)))
    .returning()
  if (!updated) throw new Error('tasks: the update returned no row')
  const changes = diffChanges<Tracked>(row, updated, TRACKED)
  if (changes.length > 0) {
    await recordActivity(tx, scope, { record: { type: 'task', id: row.id }, action, changes })
  }
  return toResponse(updated)
}

const sameValue = (a: unknown, b: unknown) => (a ?? null) === (b ?? null)

// A PATCH: `undefined` leaves a column, `null` clears it (DRZ-QUERY-05). The creator and the assignee change a task;
// the assignee and the visibility are the creator's alone. The status stamps or clears `completedAt` (AC-58). A
// merged row the table refuses (an end before the start) throws its check violation.
export async function updateTask(
  db: Database,
  scope: Scope,
  id: number,
  patch: UpdateTaskBody,
): Promise<TaskResponse | 'not-found' | 'forbidden' | 'creator-only' | 'unknown-assignee'> {
  return db.transaction(async (tx) => {
    const locked = await lockForWrite(tx, scope, id)
    if (typeof locked === 'string') return locked
    const { row, writer } = locked

    const values: Partial<typeof tasks.$inferInsert> = settable(updateTaskShape, patch)
    const changesCreatorField = CREATOR_ONLY_FIELDS.some(
      (field) => field in values && !sameValue(values[field], row[field]),
    )
    if (changesCreatorField && writer !== 'creator') return 'creator-only' as const

    if (values.assigneeUserId != null && values.assigneeUserId !== row.assigneeUserId) {
      if (!(await isActiveMember(tx, scope, values.assigneeUserId))) return 'unknown-assignee' as const
    }
    if (values.status !== undefined && values.status !== row.status) {
      values.completedAt = values.status === 'completed' ? new Date() : null
    }
    if (Object.keys(values).length === 0) return toResponse(row)
    return change(tx, scope, row, values, 'updated')
  })
}

async function setArchived(
  db: Database,
  scope: Scope,
  id: number,
  archive: boolean,
): Promise<TaskResponse | 'not-found' | 'forbidden' | 'creator-only'> {
  return db.transaction(async (tx) => {
    const locked = await lockForWrite(tx, scope, id)
    if (typeof locked === 'string') return locked
    if (locked.writer !== 'creator') return 'creator-only' as const
    if ((locked.row.archivedAt !== null) === archive) return toResponse(locked.row)
    return change(
      tx,
      scope,
      locked.row,
      { archivedAt: archive ? new Date() : null },
      archive ? 'archived' : 'unarchived',
    )
  })
}

export const archiveTask = (db: Database, scope: Scope, id: number) => setArchived(db, scope, id, true)
export const unarchiveTask = (db: Database, scope: Scope, id: number) => setArchived(db, scope, id, false)

// What the cross-cutting packages ask of a task (ADR-0002 §3): its title, and whether the caller may read it.
export const taskAdapter: RecordAdapter = {
  async titles(db, scope, ids) {
    if (ids.length === 0) return new Map()
    const rows = await db
      .select({ id: tasks.id, title: tasks.title })
      .from(tasks)
      .where(and(inArray(tasks.id, ids), readableBy(scope)))
    return new Map(rows.map((row) => [row.id, row.title]))
  },
  async readable(db, scope, ids) {
    if (ids.length === 0) return new Set()
    const rows = await db
      .select({ id: tasks.id })
      .from(tasks)
      .where(and(inArray(tasks.id, ids), readableBy(scope)))
    return new Set(rows.map((row) => row.id))
  },
}
