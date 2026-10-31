---
layer: L1d
delivery: 2026-10-31-get-started-baseline
owner: backend-developer
depends: [L1c]
status: Approved
---

**Goal.** The task repository, routes and admin forms code against the task and checklist tables and the tasks
contract, with the generic types, status, priority and visibility values.

**Skills.** `tc96-backend:drizzle-zod`, `tc96-backend:bun-test-build`

**Consumes.**
- `records`, `organizations`, `richTextSchema`, `RecordType`, parity checks — `plans/L1c-workspace-records-model.md#provides`

### Provides

- Tables: `tasks { id (PK, FK → records.id on delete cascade), organizationId, title, body rich text | null,
  status task_status default 'pending', priority task_priority | null, taskType task_type default 'other',
  assigneeUserId → users | null, startAt, endAt, isAllDay, recurrenceFrequency, recurrenceInterval, recurrenceUntil,
  reminderOffsetsMinutes int[], dueAt, completedAt, archivedAt, visibility task_visibility default 'workspace',
  createdByUserId → users, timestamps }`;
  `task_checklist_items { id, organizationId → organizations, taskId → tasks on delete cascade, title, position ≥ 0,
  completedAt | null, createdAt }`, with `(taskId, organizationId)` → `tasks (id, organization_id)` so an item never
  sits in another workspace than its task (ADR-0001 §2, I02; owner, 2026-10-31).
- Enums: `task_type` `call`·`email`·`meeting`·`follow_up`·`internal_activity`·`other`; `task_status`
  `pending`·`in_progress`·`completed`·`canceled`; `task_priority` `low`·`medium`·`high`·`urgent`;
  `task_visibility` `workspace`·`restricted`; `task_recurrence_frequency` as the vocabulary.
- `@tc96/tasks/contract/query` (table-free): `taskTypes`, `taskStatuses`, `taskPriorities`, `taskVisibilities`
  (`as const`); `taskFieldRules`; write inputs `createTaskInput`, `updateTaskInput` (partial),
  `checklistItemInput { title }`, `checklistItemPatchInput { title?, completed? }`; `CREATOR_ONLY_FIELDS =
  ['assigneeUserId','visibility']`; `listTasksQuery { archived: 'exclude'|'only'|'all' (default exclude), tag?: number,
  status?, q?, sort?, limit, offset }`, `taskParams { id }`, `checklistItemParams { id, itemId }`.
- `@tc96/tasks/contract` (table-bound): `createTaskBody`, `updateTaskBody`, `checklistItemBody`, `checklistItemPatchBody` (paired with `checklistItemPatchInput`, as the I46 parity check maps
  `*Input` to `*Body`; owner, 2026-10-31)
  from the same rules; `taskResponse` (pinned public fields), `checklistItemResponse`.

### Must hold

- Recurrence: interval ≥ 1, needs a start or deadline, end not before it; reminders > 0 and need a start or deadline;
  end not before start — AC-23
- Type is one of the six, default `other` — AC-57; status one of the four, default `pending`, `completed` iff
  `completedAt` — AC-58; priority one of the four or none — AC-59; visibility default `workspace` — AC-25
- No column or contract field for a client domain (`matterId`, `lawsuitId`) and no client task type — AC-52, AC-57
- No delete door: no delete schema in the contract — AC-27
- Write rules once in `query.ts`; value lists declared `as const` there and equal to the enums — ADR-0006 Decision

### Free to decide

Indexes, constraint names, which constraint lives in the table and which in the contract.

### Checks

- **C09** (AC-23) interval `0` refused, `1` accepted; recurrence without start or deadline refused; `recurrenceUntil`
  one second before the anchor refused, equal accepted · `unit`
- **C10** (AC-23) reminder offset `0` and `-5` refused, `1` accepted; offsets without start or deadline refused · `unit`
- **C11** (AC-23) `endAt` one second before `startAt` refused, equal accepted; all-day with start only accepted · `unit`
- **C12** (AC-23) the public field list of `taskResponse` is pinned; a new column fails until listed · `unit`
- **C169** (AC-57) each of the six types accepted; a create without type parses to `other`; `hearing`, `whatsapp`, `''` refused · `unit`
- **C170** (AC-58) each of the four statuses accepted; `done` refused; a create without status parses to `pending` · `unit`
- **C171** (AC-59) each of the four priorities accepted; a create without priority gives `null`; `priority: null` in an update clears; `critical` refused · `unit`
- **C172** (AC-25) a create without visibility parses to `workspace`; `private` refused · `unit`

### Surface, size, done

- **Surface:** `packages/infra/database/{src/schemas,drizzle}`, `packages/core/tasks/src/contract/`, its `test/`;
  widened by the owner on 2026-10-31: `packages/core/shared/test/contracts.test.ts`, for the tasks rows of I46 and I47
- **Size:** about 280 lines; backend persistence family
- **Done when:** the checks above green, and G1 and G2 pass on this layer's pull request
