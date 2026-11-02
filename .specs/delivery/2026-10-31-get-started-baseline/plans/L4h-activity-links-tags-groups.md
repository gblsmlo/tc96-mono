---
layer: L4h
delivery: 2026-10-31-get-started-baseline
owner: frontend-developer
depends: [L4e, L4f, L3f, L3i]
status: Approved
---

**Goal.** On each task, agenda entry or note page a member reads the activity trail (document events included); on
tasks and agenda entries they apply tags and link or unlink another record.

**Skills.** `tc96-frontend:tanstack-query`, `tc96-frontend:react-developer`, `tc96-tailwind:tailwind-build`

**Consumes.**
- activity and record tags routes — `plans/L3f-cross-cutting-routes.md#provides`; links routes — `plans/L3i-links-views-routes.md#provides`
- record-group slots — `plans/L4e-tasks-screens.md#provides`, `plans/L4f-agenda-notes-screens.md#provides`
- tag keys — `plans/L4d-workspace-settings.md#provides`

### Provides

- `features/activity` (trail group on tasks, agenda entries and notes), `features/record-links` (links group with a
  record picker and a remove action), a tags picker in `features/tags`; key factories rooted `['activity']`,
  `['record-links']`.

### Must hold

- The trail shows who, when and which fields changed, with pt-BR field labels — AC-38
- Document attach and remove events show on the parent's trail with the document's name — AC-61
- Tags applied from the workspace catalog, on tasks and agenda entries only — AC-41
- A link shows on both records and opens the other; the picker offers tasks and agenda entries — AC-42
- Removing a link removes it from both records — AC-64
- The trail refreshes after any write to its record — ADR-0005 §4

### Free to decide

Relative or absolute times, picker search behavior, how many events show before "ver mais".

### Checks

- **C156** (AC-38) a trail with a `title` change and a `dueAt` change renders actor, pt-BR time and "Título", "Prazo" with from and to · `component`
- **C157** (AC-41) picking two tags in the picker sends their ids and the record shows both; the note page offers no tags picker · `component`
- **C158** (AC-42) linking a task to an agenda entry lists the entry on the task with a link to its page, and the task on the entry's page · `component`
- **C211** (AC-61) a `document_attached` event renders as "Documento anexado: contrato.pdf" with actor and time, and `document_removed` likewise · `component`
- **C212** (AC-64) removing a link from the task removes it from the task's list, and the agenda entry's list no longer shows it after its keys refresh · `component`
- **I40** (—) a task update invalidates `['activity', 'task', id]`; link creation and removal invalidate both ends' `['record-links', ...]` · `component`

### Surface, size, done

- **Surface:** `apps/admin/src/features/{activity,record-links,tags}`, `apps/admin/test`, and the activity-invalidation lines in the
  write mutations of `apps/admin/src/features/{tasks,agenda,notes}/api/` (owner, 2026-11-02, after the L4h review: the trail
  must refresh after any write to its record)
- **Size:** about 270 lines; frontend family
- **Done when:** the checks above green, and G1 and G2 pass on this layer's pull request
