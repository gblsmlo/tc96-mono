---
layer: L2e
delivery: 2026-10-31-get-started-baseline
owner: backend-developer
depends: [L2d]
status: Approved
---

**Goal.** The api adds, checks, unchecks and removes checklist items on a task, for its creator and assignee.

**Skills.** `tc96-backend:drizzle-mutation`, `tc96-backend:drizzle-query`, `tc96-backend:bun-test-build`

**Consumes.**
- checklist table and contract — `plans/L1d-tasks-model.md#provides`
- `getTask`, `canChangeTask` — `plans/L2d-tasks-repository.md#provides`

### Provides

- `listChecklist(db, scope, taskId): Promise<ChecklistItemResponse[] | 'not-found'>` (order of addition)
- `addChecklistItem(db, scope, taskId, body): Promise<ChecklistItemResponse | 'not-found' | 'forbidden' | 'checklist-full'>`
- `updateChecklistItem(db, scope, { taskId; itemId }, patch): Promise<ChecklistItemResponse | 'not-found' | 'forbidden'>`
- `removeChecklistItem(db, scope, { taskId; itemId }): Promise<true | 'not-found' | 'forbidden'>`

### Must hold

- Readers of the task read its checklist; only its creator and assignee change it — AC-29, AC-25
- Items keep the order they were added; no reordering — AC-29, amendment Out of Scope
- An item of another task or workspace answers `'not-found'` — ADR-0001 §3, AC-13

### Free to decide

The item limit behind `'checklist-full'`, position handling, whether checklist changes enter the trail.

### Checks

- **C48** (AC-29) the assignee adds three items, listed in the order added; empty or blank title refused by the
  contract; check twice → stays checked with the first instant; uncheck → `completedAt` null; remove → gone; remove
  again → `'not-found'`; another member who reads the task → `'forbidden'` on add, check, remove · `integration`
- **C49** (AC-13) an item id of workspace B's task, or of another task of A, answers `'not-found'` · `integration`

### Surface, size, done

- **Surface:** `packages/core/tasks/` (checklist only)
- **Size:** about 160 lines; backend persistence family
- **Done when:** the checks above green, and G1 and G2 pass on this layer's pull request
