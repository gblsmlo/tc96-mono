---
layer: L4e
delivery: 2026-10-31-get-started-baseline
owner: frontend-developer
depends: [L4c, L3c]
status: Approved
---

**Goal.** A member lists, creates and edits tasks with type, status, priority and every other field, works the
checklist, archives as creator, sees overdue tasks marked, and reads tasks they may not change.

**Skills.** `tc96-frontend:tanstack-query`, `tc96-frontend:tanstack-router`, `tc96-frontend:react-developer`,
`tc96-frontend:react-hook-form`, `tc96-tailwind:tailwind-build`

**Consumes.**
- tasks and checklist routes — `plans/L3c-tasks-routes.md#provides`; `GET /members` — `plans/L3b-workspace-routes.md#provides`
- shell, surfaces, `toProblem` — `plans/L4c-admin-shell-onboarding.md#provides`, `plans/L4b-admin-foundation.md#provides`
- `listTasksQuery`, write inputs, value lists (table-free) — `plans/L1d-tasks-model.md#provides`

### Provides

- `/$slug/tasks` (list with search params from `listTasksQuery`, "mostrar arquivadas" toggle) and `/$slug/tasks/$id`.
- `isTaskOverdue(task: Pick<TaskResponse,'dueAt'|'status'>, now?: Date): boolean`.
- Key factory rooted `['tasks']`, `queryOptions`, mutation hooks; a record-group slot on the task page that L4g and L4h fill.

### Must hold

- Each field saved and shown back; recurrence and reminders shown as stored, with no occurrence or sending implied — AC-23
- Type picker: exactly Ligação, E-mail, Reunião, Acompanhamento, Atividade interna, Outro; default Outro — AC-57
- Status: Pendente, Em andamento, Concluída, Cancelada; default Pendente — AC-58
- Priority: Baixa, Média, Alta, Urgente, or none; clearable — AC-59
- Edit controls (fields, status, priority, checklist) for creator and assignee only; visibility, assignee and archive
  for the creator only; anyone else reads; a 403 shows the permission surface — AC-25, AC-26, AC-29
- Assignee options are the workspace's active members; a refusal keeps the previous assignee — AC-24
- Archived tasks hidden by default, shown with the toggle; no delete action — AC-27
- Overdue reads the deadline and status only — AC-28, AC-58
- Checklist items in the order added — AC-29
- Unknown, foreign or unreadable `restricted` id → not-found surface with a link to the task list — AC-13, AC-25, AC-47
- Forms validate with the write inputs from `@tc96/tasks/contract/query` — ADR-0006 Decision

### Free to decide

List layout, field controls from the patterns.

### Checks

- **C141** (AC-23) editing assignee, all-day date, deadline, weekly recurrence every 2, reminders 15 and 60 shows each value after save and reload · `component`
- **C142** (AC-24) the assignee picker lists no archived member; a 422 shows a pt-BR message and the previous assignee · `component`
- **C143** (AC-26) as the assignee (not creator), visibility, assignee and archive controls are not actionable · `component`
- **C144** (AC-27) an archived task is absent until "mostrar arquivadas" is on; unarchive returns it; no delete action exists · `component`
- **C145** (AC-28, AC-58) `isTaskOverdue`: deadline 1 ms ago and `pending` → true; deadline now → false; `completed` or `canceled` → false; start passed, no deadline → false · `unit`
- **C146** (AC-29) as creator, adding "Revisar" then "Enviar", checking one and removing it each show at once, in the order added · `component`
- **C147** (AC-13, AC-47) `/tasks/<unknown id>` renders the not-found surface with a link to `/tasks` · `component`
- **C205** (AC-57) the type picker offers exactly the six pt-BR labels in that order; a new task shows Outro · `component`
- **C206** (AC-58) a new task shows Pendente; picking Concluída shows it on the task and the overdue mark disappears · `component`
- **C207** (AC-59) a new task shows no priority; picking Alta shows it; clearing returns to none · `component`
- **C208** (AC-25) as a member neither creator nor assignee, a `workspace` task opens with no edit controls; a 403 answered to a sent change shows the permission surface · `component`
- **I37** (—) `['tasks', ...]` keys hold every server-function input; a task mutation invalidates the task's detail and the lists · `component`

### Surface, size, done

- **Surface:** `apps/admin/src/{routes/_app/$slug/tasks*,features/tasks}`, `apps/admin/test`
- **Size:** about 300 lines; frontend family
- **Done when:** the checks above green, and G1 and G2 pass on this layer's pull request
