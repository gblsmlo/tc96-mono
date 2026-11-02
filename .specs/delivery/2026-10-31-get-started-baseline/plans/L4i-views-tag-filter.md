---
layer: L4i
delivery: 2026-10-31-get-started-baseline
owner: frontend-developer
depends: [L4h, L3i]
status: Approved
---

**Goal.** A member filters the task list and the agenda by tag, and saves, reopens, renames and deletes their own
named views of the task, agenda and notes collections.

**Skills.** `tc96-frontend:tanstack-router`, `tc96-frontend:tanstack-query`, `tc96-frontend:react-developer`,
`tc96-tailwind:tailwind-build`

**Consumes.**
- `?tag=` on lists — `plans/L3f-cross-cutting-routes.md#provides`; saved-views routes — `plans/L3i-links-views-routes.md#provides`
- list routes and search params — `plans/L4e-tasks-screens.md#provides`, `plans/L4f-agenda-notes-screens.md#provides`
- `savedViewConfiguration`, `readConfiguration`, saved-view inputs (table-free) — `plans/L1g-tags-links-views-model.md#provides`

### Provides

- A tag filter in the task list and agenda toolbars, kept in the URL search params.
- `features/saved-views`: a views picker per collection that saves the current filters, sort and layout under a name,
  restores them, renames and deletes; key factory rooted `['saved-views']`.

### Must hold

- Filtering by a tag shows only records with that tag; no tag filter on notes — AC-41
- A saved view reappears in its collection for its owner only and restores the same list — AC-43
- Rename shows the new name; delete removes the view from the picker — AC-65
- Collections with saved views: tasks, agenda, notes — AC-43

### Free to decide

Mapping between search params and the stored configuration, picker placement, default view.

### Checks

- **C159** (AC-41) choosing tag "Urgente" sets `?tag=<id>` and the task list shows only tasks carrying it; the same on the agenda; clearing it shows all · `component`
- **C160** (AC-43) saving "Minhas urgentes" with tag filter, sort by deadline and board layout, navigating away, then picking it restores the same search params and layout; the agenda picker does not list it · `component`
- **C213** (AC-65) renaming "Minhas urgentes" to "Urgentes" shows the new name in the picker; deleting it removes it; a 409 on rename shows a pt-BR message · `component`
- **I41** (—) `['saved-views', collection]` keys; save, rename and delete invalidate that collection's list only · `component`

### Surface, size, done

- **Surface:** `apps/admin/src/features/{saved-views,tasks,agenda,notes}` (toolbars), `apps/admin/test`, and the tag search param in
  `apps/admin/src/routes/_app/$slug/agenda/index.tsx` (`loaderDeps`, loader query, page props) (owner, 2026-11-02, after
  the L4i review: C159 needs the loader to warm the filtered key)
- **Size:** about 240 lines; frontend family
- **Done when:** the checks above green, and G1 and G2 pass on this layer's pull request
