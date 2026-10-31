---
layer: L4j
delivery: 2026-10-31-get-started-baseline
owner: frontend-developer
depends: [L4g, L4f, L3g, L3h]
status: Approved
---

**Goal.** The member who attached a document removes it from its record, and a note's author deletes the note.

**Skills.** `tc96-frontend:tanstack-query`, `tc96-frontend:react-developer`, `tc96-tailwind:tailwind-build`

**Consumes.**
- `DELETE /documents/:id` — `plans/L3g-document-removal.md#provides`; `DELETE /notes/:id` — `plans/L3h-note-deletion.md#provides`
- documents group action slot, `['documents']` keys — `plans/L4g-documents-group.md#provides`
- note page action slot, `['notes']` keys — `plans/L4f-agenda-notes-screens.md#provides`

### Provides

- A "Remover" action on each document row the viewer attached; an "Excluir nota" action on a note the viewer wrote;
  both with confirmation and their mutation hooks in the owning features.

### Must hold

- Only the uploader is offered removal; 503 shows the "arquivos indisponíveis" message and the document stays; a
  removed document leaves the record — AC-63, AC-34
- 502 `storage-failed` and 500 show a pt-BR "não foi possível remover, tente de novo" with the row kept, and trying
  again sends the same `DELETE` — ADR-0003 Decision (removal)
- Only the author is offered deletion; after it the user is on the notes list and the note is gone — AC-62, AC-60
- A refusal (403) shows the permission surface — AC-48
- Removal invalidates the record's documents and activity; deletion invalidates the notes list and detail — ADR-0005 §4

### Free to decide

Confirmation copy, where the actions sit in the row and the page.

### Checks

- **C214** (AC-63) as the uploader, "Remover" asks confirmation, then the document leaves the group; as another member the row has no "Remover"; a 503 shows the unavailable message and the row stays; a 502 shows the retry message, the row stays, and a second try that answers 204 removes it · `component`
- **C215** (AC-62) as the author, "Excluir nota" asks confirmation, then navigates to `/notes` without the note; as another member the action is absent · `component`
- **I53** (—) a successful removal invalidates `['documents', target]` and `['activity', target]`; a deletion invalidates `['notes']` · `component`

### Surface, size, done

- **Surface:** `apps/admin/src/features/{documents,notes}`, `apps/admin/test`
- **Size:** about 150 lines; frontend family
- **Done when:** the checks above green, and G1 and G2 pass on this layer's pull request
