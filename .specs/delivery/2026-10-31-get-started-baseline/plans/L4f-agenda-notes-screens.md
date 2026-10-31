---
layer: L4f
delivery: 2026-10-31-get-started-baseline
owner: frontend-developer
depends: [L4c, L3d]
status: Approved
---

**Goal.** Every member reads the workspace's agenda entries and rich-text notes; the organizer creates, edits and
cancels an entry, the author edits a note.

**Skills.** `tc96-frontend:tanstack-query`, `tc96-frontend:tanstack-router`, `tc96-frontend:react-developer`,
`tc96-frontend:react-hook-form`, `tc96-tailwind:tailwind-build`

**Consumes.**
- agenda and notes routes — `plans/L3d-agenda-notes-routes.md#provides`
- shell, surfaces — `plans/L4c-admin-shell-onboarding.md#provides`, `plans/L4b-admin-foundation.md#provides`
- rich-text-editor pattern — `plans/L1b-design-system.md#provides`; write inputs — `plans/L1e-agenda-notes-model.md#provides`

### Provides

- `/$slug/agenda`, `/$slug/agenda/$id`, `/$slug/notes`, `/$slug/notes/$id`, pt-BR.
- Key factories rooted `['agenda']`, `['notes']`; a record-group slot on the agenda entry page that L4g and L4h fill;
  an action slot on the note page that L4j fills.

### Must hold

- Create and edit show on the agenda; cancel asks confirmation; a cancelled entry opens and shows when it was
  cancelled, never as not found — AC-30
- A note keeps its formatting when opened again — AC-31
- Edit and cancel controls for the organizer only, edit for the note's author only; others read; a 403 shows the
  permission surface — AC-60
- Unknown or foreign id → not-found surface with a link to its list — AC-47
- Forms validate with the write inputs from `contract/query` — ADR-0006 Decision

### Free to decide

Agenda layout (list, week), date formatting in pt-BR, editor toolbar.

### Checks

- **C148** (AC-30) cancelling an entry asks confirmation, then its page shows "Cancelado em <data>"; opening it later renders the entry, not the not-found surface · `component`
- **C149** (AC-31) a note saved with a heading, bold and a list reloads in the editor with the same structure · `component`
- **C150** (AC-47) `/agenda/<unknown>` and `/notes/<unknown>` render the not-found surface linking to their lists · `component`
- **C209** (AC-60) as a member who is not the organizer or author, the entry and the note open read-only with no edit or cancel control; a 403 to a sent change shows the permission surface · `component`
- **I38** (—) `['agenda']` and `['notes']` keys hold every input; cancel and update invalidate the entry and the lists · `component`

### Surface, size, done

- **Surface:** `apps/admin/src/{routes/_app/$slug/{agenda,notes}*,features/{agenda,notes}}`, `apps/admin/test`
- **Size:** about 290 lines; frontend family
- **Done when:** the checks above green, and G1 and G2 pass on this layer's pull request
