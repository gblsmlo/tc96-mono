---
product: tc96 get-started template
owner: product-manager
status: Approved
amends: .specs/PRD.md (Approved, left untouched)
date: 2026-10-31
---

## Amendment 001 — 2026-10-31 — Closes the PRD's open gaps on roles, task visibility and fields, agenda and notes reading, the quota, the cross-cutting record types, deletes and the profile

status: Approved

This amendment changes the `AC-*` listed under "Changed acceptance criteria", adds `AC-55` to `AC-65`, and changes the
text, criteria or priority of CAP-4 to CAP-13 and CAP-16. Where the approved text and this one differ, this one governs
once approved. No capability is added and no traceability row moves.

**Sources.** The facts come from the delivery plan's open gaps Q1 to Q9 and Q15
(`.specs/delivery/2026-10-31-get-started-baseline/plan.md` §6), which spec-writer read in the fork lemind-mono, and from
these files of the fork that product-manager read: `packages/core/workspaces/src/repository.ts:166,179` (the last active
owner keeps the role and is never archived), `packages/infra/database/src/schemas/tasks.ts:23-25,61-63,77` (status,
priority, type and visibility values and defaults), `packages/core/notes/src/repository.ts:76-81`,
`packages/core/documents/src/repository.ts:214-226`, `packages/core/links/src/repository.ts:122-134` and
`packages/core/saved-views/src/repository.ts:147-153` (who deletes or removes what).

**Decision rules.** product-manager decided each question under the owner's delegation ("follow the product-manager's
recommendation", 2026-10-31), with the owner's rules: what the fork has not built goes to the next delivery; nothing
specific to the client enters; and the template takes the simplest generic default that a fork can extend.

### Decisions

| Question | Decision | Reason |
| --- | --- | --- |
| Q1 (AC-17, AC-20, AC-22) | Keep the fork's rule: only an owner may grant the owner role, change an owner's role or archive an owner (AC-55). AC-20 also covers archiving the last active owner. CAP-5 stays in this delivery and moves to P0. | The fork builds the role change and the rule. Without the rule, an admin could demote every owner and take the workspace, which breaks CAP-4's promise that the workspace always has an owner. The fork also refuses to archive the last active owner (`repository.ts:179`). |
| Q2 (AC-25) | The PRD's meaning ships. `workspace` is read by every active member. `restricted` is read only by the creator and the assignee. Under either value, only the creator and the assignee change the task. A new task is `workspace`. | Named participants are already out of scope. Without them, the fork's two values would mean the same thing, so the field would do nothing. The PRD's audience works on tasks "shared in the workspace". Only reading widens; who changes a task stays as in the fork. This removes a filter and builds nothing new. |
| Q3 (US-5) | The task types are Ligação (`call`), E-mail (`email`), Reunião (`meeting`), Acompanhamento (`follow_up`), Atividade interna (`internal_activity`) and Outro (`other`). The default is Outro (AC-57). | These are the fork's values that mean the same thing in any team. The legal ones (hearing, errand, filing, expert_examination, oral_argument) belong to the client. The document and proposal workflows (analysis, document_request, document_validation, proposal) belong to that practice. `whatsapp` is one vendor's channel. A fork adds its own types to this list. |
| Q4 (US-6) | Every active member reads agenda entries and notes. Only the organizer changes or cancels an entry, and only the author changes or deletes a note (AC-60). The fork's author-only reading is not ported. | US-6 says the team keeps its appointments and written knowledge in one place, and author-only reading defeats that. It also stays consistent with Q2. Writing stays with the author, as in the fork. A fork that needs private entries or notes adds a visibility field, as tasks have. |
| Q5 (AC-36) | The quota is per workspace: 5 GiB of files across the whole workspace, with archived members' files included. Pending uploads and links do not count (AC-36 changed). | The workspace is the tenancy unit (ADR-0001) and holds its files under one prefix (ADR-0003). Files stay with the workspace when a member is archived. A per-user quota would let 25 members store 125 GiB, so it would not limit cost. Excluding pending uploads keeps the fork's rule. |
| Q6 (US-8) | The fork's subset is confirmed. Tags and links apply to tasks and agenda entries. Saved views exist for tasks, the agenda and notes. Activity is kept for tasks, agenda entries and notes. | This is what the fork builds once the client's types are cut. Under the owner's rule, anything wider goes to the next delivery. |
| Q7 (AC-38) | A document has no trail of its own. Attaching or removing a document appears on the trail of its task or agenda entry (AC-61). | A document has no page of its own, so a member reads its history where the work is. The fork builds it this way (`documents/repository.ts:225`). |
| Q8 | Add criteria for: delete a note (AC-62), remove a document (AC-63), remove a link (AC-64), rename or delete a saved view (AC-65), and task priority (AC-59). Also add task status (AC-58): the plan carries status for AC-28, and no criterion let a member set it. Leave out checklist reordering and tag hierarchy. | Without the four removals, a wrong note, attachment, link or view stays forever, and their absence irritates users. The fork builds all four. Priority and status are basic task fields that the owner's "task fields ship by default" covers. Reordering and a tag hierarchy are refinements, not basics. A fork adds them. Deleting a task stays out: tasks are archived (AC-27). |
| Q9 (AC-49) | Confirmed. The profile shows name and e-mail read-only. Preferences is a section of the settings navigation, as AC-49 says. | The fork does not build profile editing, so it goes to the next delivery. Listing preferences in settings is placement only and adds no capability. It gives the user one place for every setting. |
| Q15 | Yes. A deleted note's trail is kept and ends with who deleted it and when (AC-62). No screen shows it in this delivery. | The fork writes a `deleted` event and keeps the trail (`notes/repository.ts:79`). Porting it as it is costs less than adding a cascade. It also keeps "who deleted what" for a later audit screen. Events about a removed document stay on its parent's trail, which still exists (AC-61). |

### Changed acceptance criteria

- **AC-20** (changes the approved AC-20) Given a workspace with one active owner, when anyone tries to change that
  owner's role to admin or member, or to archive that owner, then it is refused and the owner keeps the role and
  access. Archived owners do not count as active. With two or more active owners, an owner may lower or archive another
  owner (AC-55), as long as one active owner remains.
- **AC-22** (changes the approved AC-22 and closes its gap) Given an owner or admin on the members page, when they
  change a member's role among owner, admin and member, then the new role applies on that member's next request.
  Changes that involve the owner role follow AC-55, and the last active owner follows AC-20.
- **AC-25** (changes the approved AC-25 and closes its gap) Given a task with visibility `workspace`, when any active
  member of its workspace lists or opens it, then they can read it. Given visibility `restricted`, only its creator
  and its assignee find it in the list or open it; anyone else who opens its address gets the not-found surface
  (AC-13) (proposed). Under either visibility, only the creator and the assignee change the task, including its
  checklist, and AC-26's creator-only actions stand. Any other member reads a `workspace` task with no way to change
  it, and a change they send is refused with the permission surface. A new task's visibility is `workspace`.
- **AC-29** (changes the approved AC-29) Given a task, when its creator or assignee adds, checks or removes checklist
  items, then the checklist on the task shows the change, with the items in the order they were added.
- **AC-36** (changes the approved AC-36 and closes its gap) Given a workspace whose available files total 5 GiB
  (5 × 1024³ bytes), counting the files of every member, archived members included, when a member tries to upload one
  more file that would bring the total above 5 GiB, then the upload is refused with a quota message. An upload that
  brings the total to exactly 5 GiB is accepted. Uploads not yet completed and links do not count. The quota belongs to
  the workspace, not to the user.
- **AC-38** (changes the approved AC-38) Given a task, agenda entry or note, when a member creates or changes it, then
  the record's activity trail shows who did it, when, and which fields changed. Documents follow AC-61.
- **AC-41** (changes the approved AC-41) Given a task or an agenda entry, when a member applies tags and then filters
  the task list or the agenda by a tag, then only records with that tag appear. Notes and documents are not tagged.
- **AC-42** (changes the approved AC-42) Given two records of the same workspace, each a task or an agenda entry, when
  a member who can read both links them, then each record shows the link to the other and opens it. A member who
  cannot read one end (AC-25) does not see that link. A record cannot be linked to itself, and linking the same two
  records again adds no second link. (proposed: the last two sentences)
- **AC-43** (changes the approved AC-43) Given the task list, the agenda or the notes list, when a member saves its
  current filters, sort and layout under a name, then the saved view reappears in that collection for that member only
  and restores the same list when opened.
- **AC-49** (changes the approved AC-49 and closes its gap) Given workspace settings, when a user opens them, then
  their navigation offers profile, preferences, workspace, members and tags, and no client-specific section. The
  profile shows the user's name and e-mail read-only, with no way to change them.

### New acceptance criteria

- **AC-55** Given an admin who is not an owner, when they try to give the owner role to a member, change an owner's
  role or archive an owner, then it is refused with the permission surface and the member is unchanged. Given an
  owner, the same actions are allowed, within AC-20.
- **AC-56** Given a user with the `member` role, when they try to archive or unarchive a member or change a role, then
  it is refused with the permission surface and nothing changes. (proposed)
- **AC-57** Given a member creating or editing a task, when they pick its type, then the choices are exactly Ligação,
  E-mail, Reunião, Acompanhamento, Atividade interna and Outro. A task created without a type is Outro, and any other
  value is refused.
- **AC-58** Given a task, when its creator or assignee sets its status, then the status is one of Pendente, Em
  andamento, Concluída and Cancelada, and it is shown on the task. A new task is Pendente, and a Concluída or Cancelada
  task is never marked overdue (AC-28). (proposed: the criterion; the values are the fork's)
- **AC-59** Given a task, when its creator or assignee sets a priority, then the priority is one of Baixa, Média, Alta
  and Urgente, and it is shown on the task. A new task has no priority, and a set priority can be cleared.
- **AC-60** Given an agenda entry or a note, when any active member of its workspace lists or opens it, then they can
  read it. Only the entry's organizer edits or cancels it, and only the note's author edits or deletes it. A change by
  anyone else is refused with the permission surface, and the record is unchanged.
- **AC-61** Given a task or an agenda entry, when a member attaches a document to it (a file once its upload
  completes, a link once it is saved) or removes one (AC-63), then that record's activity trail shows who did it, when,
  and the document's name. An upload that never completes leaves no event. A document has no trail of its own.
- **AC-62** Given a note, when its author deletes it, then it leaves the notes list and its address shows the
  not-found surface. Its activity trail is kept and ends with who deleted it and when, although no screen in this
  delivery shows a deleted note's trail.
- **AC-63** Given a document on a task or an agenda entry, when the member who attached it removes it, then it leaves
  the record and its file can no longer be downloaded. When anyone else tries, it is refused and the document stays.
  When the api has no storage configured, removing a file document is refused with the same "files are unavailable"
  message as AC-34 and the document stays, while removing a link works. (proposed: the storage-off sentence)
- **AC-64** Given a link between two records, when a member who can read both ends removes it, then neither record
  shows it any more.
- **AC-65** Given a saved view, when the member who saved it renames or deletes it, then the collection shows the new
  name, or no longer offers the view. No other member can see, rename or delete it.

### Capabilities changed

| ID | Capability | Satisfies | Priority |
| --- | --- | --- | --- |
| CAP-4 | An owner or admin renames the workspace and archives or restores members within a 25-member limit, never deleting a member or leaving the workspace without an active owner | AC-15, AC-16, AC-17, AC-18, AC-19, AC-20, AC-21, AC-55, AC-56 | P0 |
| CAP-5 | An owner or admin changes a member's role, and only an owner grants, changes or archives an owner | AC-22, AC-55, AC-56 | P0 (was P1: the fork builds the role change) |
| CAP-6 | A member plans and tracks tasks with type, status, priority, assignee, date, deadline, recurrence, reminders, checklist, visibility and archive | AC-23, AC-24, AC-25, AC-26, AC-27, AC-28, AC-29, AC-57, AC-58, AC-59 | P0 |
| CAP-7 | A member keeps agenda entries that the whole workspace reads, cancellable without disappearing | AC-30, AC-60 | P0 |
| CAP-8 | A member writes rich-text notes that the whole workspace reads, and the author can delete them | AC-31, AC-60, AC-62 | P0 |
| CAP-9 | A member attaches files and links to tasks and agenda entries, and removes the ones they attached, within a workspace storage quota, with links working even when file storage is off | AC-32, AC-33, AC-34, AC-35, AC-36, AC-37, AC-63 | P0 |
| CAP-10 | A member reads the activity trail of every task, agenda entry and note, including the events of their documents | AC-38, AC-61, AC-62 | P0 |
| CAP-11 | An owner or admin keeps a workspace tag catalog, and members tag tasks and agenda entries and filter by tag | AC-39, AC-40, AC-41 | P0 |
| CAP-12 | A member links tasks and agenda entries of the workspace to each other and removes those links | AC-42, AC-64 | P0 |
| CAP-13 | A member saves, reopens, renames and deletes their own named views of tasks, the agenda and notes | AC-43, AC-65 | P0 |
| CAP-16 | An end user reaches a read-only profile, preferences, workspace, members and tags from one settings area | AC-49 | P0 |

This replaces the approved sentence "CAP-5 is P1 because the fork's role change is not confirmed (AC-22)": the fork
has the role change (plan Q1).

### Out of Scope added

- Task types that are specific to the client or to one channel: whatsapp, analysis, document_request,
  document_validation, proposal, hearing, errand, filing, expert_examination and oral_argument. A fork adds its own.
- Reordering checklist items. The fork has it, but it is a refinement, not a basic. Items keep the order they were
  added (AC-29), and a fork adds reordering.
- A tag hierarchy. The catalog is flat. The fork has a hierarchy, but no generic need for it was given.
- Tags on notes and documents, saved views of documents, and documents as link targets. The fork does not build them
  (plan Q6), so the owner's rule sends them to the next delivery.
- Private agenda entries or notes, and named participants on restricted tasks (the latter is already out in the
  approved PRD).
- Changing name, e-mail or password from the profile. The fork does not build it (plan Q9).
- A screen that shows a deleted note's trail.

### Traceability

No row moves: no capability is added, and every changed capability stays under the same `PO-*` and `OBJ-*` rows as in
the approved PRD.

### Gaps closed

From the approved PRD's Open gaps: AC-22 (role change exists in the fork), AC-25 (meaning decided), US-5 (generic
types), US-6 (who reads agenda entries and notes), AC-36 (per workspace), US-8 (record types and collections) and
AC-49 (profile). This also answers ADR-0003's open question on the quota's unit.

### Open gaps

- OBJ-1 and OBJ-4 targets, and whether the slug appears in the admin address: unchanged from the approved PRD —
  decided by: owner (OBJ-1, OBJ-4), software-architect (slug).

### Assumptions (product-manager's, to be confirmed by the owner)

- Teams that fork the template share their work, so tasks marked `workspace`, agenda entries and notes are read by
  every active member (Q2, Q4). This is invalidated if a fork's first users ask for private entries or notes.
- Uploads started at the same time may each pass the quota check and together exceed 5 GiB by the size of the uploads
  in progress, because pending uploads are not counted (AC-36). This is invalidated if a fork bills on stored bytes.
