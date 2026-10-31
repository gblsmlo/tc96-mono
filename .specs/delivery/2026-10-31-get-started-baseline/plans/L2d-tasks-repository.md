---
layer: L2d
delivery: 2026-10-31-get-started-baseline
owner: backend-developer
depends: [L2c]
status: Approved
---

**Goal.** The api reads and writes tasks inside the caller's workspace, with visibility, writers, type, status,
priority, assignee and archive rules held in the repository.

**Skills.** `tc96-backend:drizzle-mutation`, `tc96-backend:drizzle-query`, `tc96-backend:bun-test-build`

**Consumes.**
- tasks tables and contract — `plans/L1d-tasks-model.md#provides`
- `createRecord`, `recordActivity`, `diffChanges` — `plans/L2c-records-activity-core.md#provides`
- `record_tags` — `plans/L1g-tags-links-views-model.md#provides`

### Provides

- `createTask(db, scope, body): Promise<TaskResponse | 'unknown-assignee'>`
- `getTask(db, scope, id): Promise<TaskResponse | 'not-found'>`
- `listTasks(db, scope, query: ListTasksQuery): Promise<{ items: TaskResponse[]; total: number }>`
- `updateTask(db, scope, id, patch): Promise<TaskResponse | 'not-found' | 'forbidden' | 'creator-only' | 'unknown-assignee'>`
- `archiveTask` · `unarchiveTask(db, scope, id): Promise<TaskResponse | 'not-found' | 'forbidden' | 'creator-only'>`
- `taskAdapter: RecordAdapter`; `canChangeTask(db, scope, id): Promise<'yes' | 'forbidden' | 'not-found'>` (for the checklist)
- Seed: tasks in the seeded workspace covering each status, type and priority, one overdue, one archived, one restricted.

### Must hold

- `workspace` tasks are listed and opened by every active member; `restricted` only by creator and assignee, and
  anyone else gets `'not-found'` — AC-25
- Only creator and assignee change a task; another member who reads it gets `'forbidden'`; visibility, assignee and
  archive only by the creator (`'creator-only'` to the assignee) — AC-25, AC-26
- Status and priority set by creator or assignee; `completed` stamps `completedAt`, leaving it clears it — AC-58, AC-59
- The assignee is an active member of the same workspace — AC-24
- Archived tasks leave the default list and return on unarchive; no delete — AC-27
- Recurrence and reminders are stored only: no occurrence row is created — AC-23
- Every read and write is scoped by `organizationId`; another workspace's id is `'not-found'` — ADR-0001 §3, AC-13, AC-14
- Each create and change records activity with the changed fields — AC-38

### Free to decide

Search and sort columns, how the tag filter joins, list pagination defaults.

### Checks

- **C39** (AC-23, AC-57) a task with every field set, type `meeting`, reads back equal; a weekly recurrence adds no other task row · `integration`
- **C40** (AC-24) assignee archived, of workspace B, or nonexistent → `'unknown-assignee'` and the previous assignee kept; an active member → saved · `integration`
- **C41** (AC-25) a `workspace` task appears in the list and by id for every active member; a `restricted` one only for creator and assignee, and another member gets neither the row nor the id (`'not-found'`) · `integration`
- **C42** (AC-26) the assignee archiving, unarchiving, changing visibility or assignee → `'creator-only'`; the task is unchanged · `integration`
- **C43** (AC-27) default list excludes archived; `archived: 'only'` and `'all'` include it; unarchive returns it to the default list · `integration`
- **C44** (AC-13, AC-14) with A's scope: get, update, archive of B's task → `'not-found'`, B unchanged; A's list holds no B row · `integration`
- **C45** (AC-38) changing title and deadline records one event with exactly those two fields · `integration`
- **C46** (AC-41) list with `tag` returns only tasks carrying it; a tag of B returns none · `integration`
- **C47** (AC-50) the tasks seed passes the tasks contract · `integration`
- **C175** (AC-25) a member who is neither creator nor assignee updating a `workspace` task, or archiving it → `'forbidden'`; the task is unchanged · `integration`
- **C176** (AC-58) creator and assignee each set `in_progress`, `completed` (stamps `completedAt`), back to `pending` (clears it), `canceled`; another member → `'forbidden'` · `integration`
- **C177** (AC-59) the assignee sets `high`, then `null` clears it; another member → `'forbidden'` · `integration`

### Surface, size, done

- **Surface:** `packages/core/tasks/` (outside `src/contract/`), `packages/infra/database/src/seeds`
- **Size:** about 300 lines; backend persistence family; G3 (authorization path)
- **Done when:** the checks above green, and G1, G2 and G3 pass on this layer's pull request
