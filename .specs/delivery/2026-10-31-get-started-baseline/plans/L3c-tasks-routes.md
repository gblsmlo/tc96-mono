---
layer: L3c
delivery: 2026-10-31-get-started-baseline
owner: backend-developer
depends: [L3b, L2e]
status: Approved
---

**Goal.** The admin lists, creates, reads, changes, archives tasks and edits their checklist over HTTP.

**Skills.** `tc96-backend:elysia-build`, `tc96-backend:elysia-schema`, `tc96-core:http-contract`,
`tc96-backend:bun-test-build`

**Consumes.**
- `workspace` macro — `plans/L3b-workspace-routes.md#provides`
- tasks repository — `plans/L2d-tasks-repository.md#provides`; checklist — `plans/L2e-task-checklist.md#provides`
- tasks contract — `plans/L1d-tasks-model.md#provides`

### Provides

All under `{ workspace: true }`:
- `GET /tasks?<listTasksQuery>` → 200 `{ items: TaskResponse[]; total: number }`
- `POST /tasks` → 201 `TaskResponse` | 422 (`unknown-assignee` on path `['assigneeUserId']`)
- `GET /tasks/:id` → 200 | 404
- `PATCH /tasks/:id` → 200 | 403 (`forbidden`, `creator-only`) | 404 | 422
- `POST /tasks/:id/archive`, `POST /tasks/:id/unarchive` → 200 | 403 | 404
- `GET /tasks/:id/checklist` → 200 `ChecklistItemResponse[]` | 404
- `POST /tasks/:id/checklist` → 201 | 403 | 404 | 422 (`checklist-full`)
- `PATCH /tasks/:id/checklist/:itemId` → 200 | 403 | 404; `DELETE /tasks/:id/checklist/:itemId` → 204 | 403 | 404

### Must hold

- No route deletes a task — AC-27, ADR-0002 rule 6
- A member who reads a task but may not change it gets 403 and the task is unchanged — AC-25, AC-26
- A `restricted` task, or another workspace's id, answers 404 to who cannot read it, the same as a missing one — AC-25, AC-13

### Free to decide

OpenAPI summaries, list defaults.

### Checks

- **C91** (AC-23) POST with type, assignee, start, end, all-day off, deadline, weekly recurrence every 2 until a date, reminders `[15, 60]` → 201; GET returns each value · `integration`
- **C92** (AC-24) PATCH assignee to an archived member → 422; GET shows the previous assignee · `integration`
- **C93** (AC-25) another active member: `workspace` task in `GET /tasks` and GET → 200; `restricted` task absent from the list and GET → 404 · `integration`
- **C94** (AC-26) the assignee's archive and visibility change → 403; GET unchanged · `integration`
- **C95** (AC-27) `DELETE /tasks/:id` → 404 or 405 and the task remains; archive → absent from `GET /tasks`, present with `archived=all` · `integration`
- **C96** (AC-29) the assignee POSTs two items → 201 each, listed in that order; PATCH `completed: true` → checked; DELETE → 204; another member's POST → 403 · `integration`
- **C97** (AC-13, AC-14) B's task id → 404 on GET, PATCH, archive and checklist; `GET /tasks` holds no B task · `integration`
- **C186** (AC-25) a member who is neither creator nor assignee PATCHes a `workspace` task → 403 problem; GET unchanged · `integration`
- **C187** (AC-57, AC-58, AC-59) POST without type, status, priority → 201 with `other`, `pending`, `null`; the assignee PATCHes status `completed` and priority `urgent` → 200; `taskType: 'hearing'` → 422 · `integration`

### Surface, size, done

- **Surface:** `apps/api/src/modules/tasks`, `apps/api/test`
- **Size:** about 290 lines; backend http family
- **Done when:** the checks above green, and G1 and G2 pass on this layer's pull request
