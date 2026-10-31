---
product: tc96 get-started template
owner: product-manager
status: Approved
---

### Summary

tc96 is the monorepo template every new studio project is forked from, and this PRD makes its get-started baseline a
working multi-member product rather than an empty skeleton: a workspace with onboarding, members and settings, four
default domains (Tasks, Agenda, Notes, Documents) with an activity trail, tags, record links and saved views, login
on the public web, and optional file storage. It serves two people: the developer who forks the template, who should
start from these generic capabilities instead of rebuilding them, and that project's end users, who sign up, own a
workspace and work in the admin. The outcome promised is that a fresh fork runs this baseline, with no vocabulary or
dependency of any one client's domain, so each project starts at its own problem.

User-facing language: the admin's copy and the public web's login and signup copy are in pt-BR — source: owner,
2026-10-31 ("admin em pt-BR").

### Problem and Opportunity

- **PO-1** Every project forked from tc96 rebuilds the same generic capabilities (workspace, members, tasks, agenda,
  notes, documents, activity, tags, links, saved views) before it reaches its own problem — evidence: the fork
  lemind-mono built all of them on top of tc96 in 50 commits, while tc96 still ships only users and auth — source:
  `.specs/triage/2026-10-31-lemind-baseline.md` (header, S1, S2, S4–S6, S11). That the next projects need the same set
  is `(hypothesis)`, adopted by the owner's decision that the set ships by default (triage, "Owner answers").
- **PO-2** The generic capabilities, as built in the fork, are tangled with that client's own domains (legal matters,
  contacts, sensitive-data encryption), so they cannot be copied as they are — evidence: tasks, documents, tags,
  links and saved views depend on the legal and contacts packages — source: triage S3, S4 facts
  (`lemind-mono/packages/core/*/package.json`).
- **PO-3** An end user of a fresh fork has nowhere to work as a team: tc96 has no workspace, no membership and no
  access decision, and its public web is a placeholder — evidence: no organization plugin, `/me` auth-only, web is a
  single heading — source: triage S5 facts (`tc96-mono/packages/core/auth/src/auth.ts:35-63`), S9 facts
  (`tc96-mono/apps/web/src/pages/index.astro:11`).
- **PO-4** A developer who forks cannot run file features without a storage account, and has no design system to build
  screens with — evidence: tc96 has no storage and none of the design-system packages; the fork's api boots without
  storage and serves links — source: triage S6, S10 facts; `lemind-mono/AGENTS.md` (Files).

### Target Audience

| Who | What they need | Source |
| --- | --- | --- |
| Developer forking tc96 | Run a fork that already has workspace, the four domains and the cross-cutting set, with no client vocabulary to strip, and start screens from installed patterns | triage request and "Owner answers" |
| End user of a forked project (owner or admin of a workspace) | Sign up, create the workspace, rename it, see and manage its members | triage S1; `lemind-mono/docs/plans/workspace.md` |
| End user of a forked project (member) | Work on tasks, agenda entries, notes and documents shared in the workspace, find them by tag and saved view, see who changed what | triage S2 |

### Objectives

| ID | Objective | Metric | Target |
| --- | --- | --- | --- |
| OBJ-1 | A fork reaches the running baseline without rebuilding it | Time from clone to a signed-in user in the admin of a seeded workspace with every domain populated, following the README | [GAP: target time and its baseline — decides: owner] |
| OBJ-2 | The template carries no client's domain | Occurrences of the client's own vocabulary and packages (legal matters and lawsuits, their phases, contacts people and companies, sensitive-data encryption, the client's name) in the template | 0 |
| OBJ-3 | The baseline stays healthy on a fresh fork | `bun run check` on a fresh fork with no storage variables set | green |
| OBJ-4 | Each new project reuses the baseline instead of rewriting it | Count of the listed generic capabilities a new fork rewrites rather than extends | [GAP: target and how it is collected — decides: owner] |

Guardrail for OBJ-1 and OBJ-4: the api boots and the admin works on a fork with no storage account (AC-34, AC-35).

### User Stories

1. **US-1 Sign in on the public web and land in the admin**
   As an end user, I want to sign up and log in on the project's public site and be taken to the admin, so that I
   reach my work without a second login.
   - **AC-01** Given a visitor without a session, when they open any admin page, then they are sent to the public
     web's login page carrying the admin path they asked for.
   - **AC-02** Given a visitor on the login page with a redirect to an admin path, when they log in, then they land on
     that admin path.
   - **AC-03** Given a visitor on the login page with a redirect to an address outside the admin, when they log in,
     then the redirect is ignored and they land on the admin's home.
   - **AC-04** Given a visitor on the public web's signup page, when they sign up with a valid name, e-mail and
     password, then they are signed in and taken to the admin.
   - **AC-05** Given a signed-in user in the admin, when they log out, then they are on the public web's login page and
     admin pages send them back to login.

2. **US-2 Create my workspace on first access**
   As a new end user, I want a one-step onboarding that creates my workspace, so that I can start working.
   - **AC-06** Given a signed-in user with no membership, when they open the admin, then they are sent to the
     onboarding page.
   - **AC-07** Given the onboarding form, when the user types a name, then the address (slug) field is filled with a
     suggestion derived from the name, lowercase and without accents, until the user edits the slug.
   - **AC-08** Given the onboarding form, when the user submits a name of at least 2 characters and a slug of 2 to 48
     characters made of lowercase letters and digits in hyphen-separated groups, then the workspace is created, the
     user is its owner, and they land on the workspace's home.
   - **AC-09** Given the onboarding form, when the slug is already taken or is a reserved word, then the workspace is
     not created and the slug field shows why.
   - **AC-10** Given a user who already belongs to a workspace, when they submit onboarding again or open the
     onboarding page, then no second workspace is created and they land on their workspace's home.

3. **US-3 Only active members reach a workspace, and only its own records**
   As an end user, I want the admin to decide my access from my membership, so that I never see another workspace's
   data.
   - **AC-11** Given a user whose membership was archived, when they open the admin, then they see the no-access page
     and no workspace data.
   - **AC-12** Given a user whose access cannot be resolved, when they open the admin, then they see the no-access page.
   - **AC-13** Given two workspaces, when a member of one opens the address of a record that belongs to the other,
     then they see the not-found surface, the same one an id that does not exist shows.
   - **AC-14** Given a member, when they list any domain (tasks, agenda, notes, documents, tags, saved views), then
     only records of their own workspace appear.

4. **US-4 Manage the workspace and its members**
   As a workspace owner or admin, I want to rename the workspace and archive or restore members, so that the team
   stays accurate without losing anyone's history.
   - **AC-15** Given an owner or admin on workspace settings, when they change the name and leave the field, then the
     new name is saved and shown; the slug is shown read-only.
   - **AC-16** Given a member with the `member` role, when they try to rename the workspace, then it is refused with
     the permission surface and the name is unchanged.
   - **AC-17** Given an owner or admin on the members page, when they archive a member, then that member is marked
     archived, keeps their records, and gets the no-access page on their next request (AC-11).
   - **AC-18** Given an archived member, when an owner or admin unarchives them, then that member reaches the workspace
     again.
   - **AC-19** Given the members page, when anyone looks for a way to delete a member, then none is offered; removal is
     always an archive.
   - **AC-20** Given a workspace with a single owner, when someone tries to change that owner's role to a lower one,
     then it is refused and the owner keeps the role.
   - **AC-21** Given a workspace with 25 members, archived members included, when a 26th membership is added by any
     path, then it is refused and the workspace still has 25 members. (proposed: archived members count, because
     unarchiving one must never push the workspace over the limit)
   - **AC-22** Given an owner or admin, when they change a member's role among owner, admin and member, then the new
     role applies on that member's next request. [GAP: the triage records only the last-owner block (S5), not a
     role-change route or screen in the fork — decides: spec-writer confirms from the fork's code; if absent it moves
     to the next delivery under the owner's rule]

5. **US-5 Work on tasks**
   As a member, I want tasks with a type, an assignee, a date, a deadline, recurrence, reminders, a checklist and
   visibility, so that the team plans and tracks its work.
   - **AC-23** Given a member creating or editing a task, when they set its type, assignee, date (start, end or all
     day), deadline, recurrence (frequency, interval of 1 or more, optional end) and reminder offsets, then each value
     is saved and shown back on the task. Recurrence and reminders are stored and shown only: no occurrence is
     generated and no reminder is sent.
   - **AC-24** Given a task, when the assignee chosen is not an active member of the same workspace, then the change
     is refused and the task keeps its previous assignee. (proposed)
   - **AC-25** Given a task with visibility `workspace`, when any active member of the workspace opens it, then they
     can read it; given visibility `restricted`, only its creator and its assignee can read and change it. [GAP: the
     triage does not record how the fork's task visibility reads under workspaces — decides: spec-writer confirms
     against the fork; a mismatch returns to product-manager]
   - **AC-26** Given a task, when someone other than its creator tries to archive or unarchive it, change its
     visibility or change its assignee, then it is refused and the task is unchanged.
   - **AC-27** Given the creator of a task, when they archive it, then it disappears from the task list by default,
     shows again with the "show archived" toggle, and returns to the list when unarchived. No action deletes a task.
   - **AC-28** Given a task whose deadline has passed and is not done, when it is listed, then it is marked overdue;
     the planned date alone never marks it overdue.
   - **AC-29** Given a task, when a member adds, checks or removes checklist items, then the checklist shows the change
     on the task.
   - [GAP: the task type values must be generic; the fork's values were written for a legal practice — decides:
     spec-writer lists the fork's values, product-manager replaces any client-specific one]

6. **US-6 Keep the agenda and notes**
   As a member, I want agenda entries and notes, so that the team keeps its appointments and its written knowledge
   in the same place as its tasks.
   - **AC-30** Given a member, when they create, edit or cancel an agenda entry, then the agenda shows it; a cancelled
     entry still opens and shows when it was cancelled, and is never treated as not found.
   - **AC-31** Given a member, when they create or edit a note with rich text, then the note keeps its formatting when
     opened again.
   - [GAP: who reads an agenda entry and a note inside a workspace (every member or only the author) is not in the
     triage — decides: spec-writer reports the fork's behavior, product-manager confirms it as the default]

7. **US-7 Attach documents to tasks and agenda entries**
   As a member, I want to attach files and links to tasks and agenda entries, so that the material of the work stays
   with the work.
   - **AC-32** Given a task or agenda entry and configured storage, when a member uploads a file, then after the upload
     completes the document appears on the record as available and can be downloaded by anyone who can read the
     record.
   - **AC-33** Given an upload that started but never completed, when the record is opened, then that document is not
     shown as available.
   - **AC-34** Given an api running with no storage configured, when a member tries to upload or download a file, then
     the admin tells them files are unavailable, and nothing is saved as available.
   - **AC-35** Given an api running with no storage configured, when a member attaches a link to a task or agenda entry,
     then the link is saved and opens.
   - **AC-36** Given a total of stored files at 5 GiB, when a member tries to upload one more file whose size would
     exceed 5 GiB, then the upload is refused with a quota message; an upload that brings the total to exactly 5 GiB
     is accepted. [GAP: whether the 5 GiB quota counts per user or per workspace — decides: spec-writer reports the
     fork's unit, product-manager confirms]
   - **AC-37** Given a document, when someone other than the member who started its upload tries to confirm it, then
     it is refused.

8. **US-8 See the trail, tag, link and save views**
   As a member, I want each record's history, shared tags, links between records and my own saved views, so that I
   find work and understand how it changed.
   - **AC-38** Given a task, agenda entry, note or document, when a member creates or changes it, then the record's
     activity trail shows who did it, when, and which fields changed.
   - **AC-39** Given an owner or admin in tag settings, when they create, rename or remove a tag, then the workspace's
     tag catalog shows the change for every member.
   - **AC-40** Given a tag catalog with "Urgent", when someone creates " urgent " (case or spacing variant), then no
     duplicate tag is created.
   - **AC-41** Given a record, when a member applies tags and then filters its list by a tag, then only records with
     that tag appear.
   - **AC-42** Given a task and an agenda entry of the same workspace, when a member links them, then each record shows
     the link to the other and opens it.
   - **AC-43** Given a collection list, when a member saves its current filters, sort and layout under a name, then the
     saved view reappears in that collection and restores the same list when opened.
   - [GAP: which record types are taggable and linkable, and which collections have saved views, once the client's
     legal and contacts types are cut — decides: spec-writer lists the fork's types without them, product-manager
     confirms]

9. **US-9 Adjust the interface and read clear page states**
   As an end user, I want preferences for theme, font size and link underline, and clear pages when something fails,
   so that the admin is comfortable and never leaves me at a dead end.
   - **AC-44** Given the preferences page, when the user picks a theme (system, light, dark), a font size (small,
     default, large) or underlined links, then the admin applies it at once and keeps it after reload on the same
     device. Defaults: theme `system` (proposed: the template should follow the end user's operating system rather than
     the fork's dark default), font size `default`, links not underlined.
   - **AC-45** Given stored preferences with one unknown value, when the admin loads, then only that preference returns
     to its default and the others are kept.
   - **AC-46** Given a list or page whose data fails to load, when it renders, then it shows the error surface with a
     retry action that loads it again.
   - **AC-47** Given an address that matches no record, when it opens, then it shows the not-found surface with one
     neutral line and a link back to that record's list.
   - **AC-48** Given an action or page the member's role does not allow, when it is answered as forbidden, then it
     shows the permission surface.
   - **AC-49** Given workspace settings, when a user opens it, then its navigation offers profile, preferences,
     workspace, members and tags, and no client-specific section. [GAP: what the profile page lets the user change is
     not in the triage — decides: spec-writer reports the fork's page]

10. **US-10 Fork and run the baseline**
    As a developer, I want a fresh fork to run with seeded data, an optional storage and every pattern installed, so
    that I start the project at its own problem.
    - **AC-50** Given a fresh fork with no storage variables, when the developer follows the README setup (env files,
      database, migrations, seed, dev), then the api, admin and web start, and a seeded user signs in to a seeded
      workspace with records in every default domain.
    - **AC-51** Given a fresh fork with no storage variables, when the developer runs `bun run check`, then it passes.
    - **AC-52** Given the template, when it is searched for the client's own vocabulary and packages (legal matters and
      lawsuits, their phases, contacts people and companies, sensitive-data encryption, the client's name), then
      nothing is found.
    - **AC-53** Given a fresh fork, when the developer looks for a tc96 parttens pattern, then every pattern of the
      registry is already installed, and an import that goes up the design-system layers fails `bun run lint`.
    - **AC-54** Given a fresh fork with the storage variables set for Cloudflare R2, when the api starts, then file
      upload and download work (AC-32).

### Capabilities

| ID | Capability | Satisfies | Priority |
| --- | --- | --- | --- |
| CAP-1 | An end user signs up and logs in on the public web and lands on the admin page they asked for, never outside it | AC-01, AC-02, AC-03, AC-04, AC-05 | P0 |
| CAP-2 | A new end user creates their single workspace in one onboarding step with a suggested, validated address | AC-06, AC-07, AC-08, AC-09, AC-10 | P0 |
| CAP-3 | Access to the admin follows the user's membership, and a member sees only their own workspace's records | AC-11, AC-12, AC-13, AC-14 | P0 |
| CAP-4 | An owner or admin renames the workspace and archives or restores members within a 25-member limit, never deleting a member or leaving the workspace without an owner | AC-15, AC-16, AC-17, AC-18, AC-19, AC-20, AC-21 | P0 |
| CAP-5 | An owner or admin changes a member's role (proposed) | AC-22 | P1 |
| CAP-6 | A member plans and tracks tasks with type, assignee, date, deadline, recurrence, reminders, checklist, visibility and archive | AC-23, AC-24, AC-25, AC-26, AC-27, AC-28, AC-29 | P0 |
| CAP-7 | A member keeps agenda entries, cancellable without disappearing | AC-30 | P0 |
| CAP-8 | A member writes rich-text notes | AC-31 | P0 |
| CAP-9 | A member attaches files and links to tasks and agenda entries, within a storage quota, with links working even when file storage is off | AC-32, AC-33, AC-34, AC-35, AC-36, AC-37 | P0 |
| CAP-10 | A member reads the activity trail of every record | AC-38 | P0 |
| CAP-11 | An owner or admin keeps a workspace tag catalog, and members tag records and filter by tag | AC-39, AC-40, AC-41 | P0 |
| CAP-12 | A member links records of the workspace to each other | AC-42 | P0 |
| CAP-13 | A member saves and reopens named views of a collection | AC-43 | P0 |
| CAP-14 | An end user sets theme, font size and link underline per device | AC-44, AC-45 | P0 |
| CAP-15 | An end user meets a clear error, not-found or permission page instead of a dead end | AC-16, AC-46, AC-47, AC-48 | P0 |
| CAP-16 | An end user reaches profile, preferences, workspace, members and tags from one settings area | AC-49 | P0 |
| CAP-17 | A developer forks the template and runs the whole baseline with seeded data and a green check, without a storage account | AC-50, AC-51, AC-54 | P0 |
| CAP-18 | A developer starts from a template free of any client's domain | AC-52 | P0 |
| CAP-19 | A developer builds screens from every tc96 parttens pattern, already installed, with the layer rules enforced | AC-53 | P0 |

Priorities follow the owner's decision that every listed domain, the cross-cutting set, preferences, task fields and
page states ship by default; CAP-5 is P1 because the fork's role change is not confirmed (AC-22).

Recommendation on the workspace limits (the owner delegated it to product-manager):

- **One workspace per account: keep it as the template default.** The access decision (first access, archived,
  ready), the single membership adopted into the session and the absence of a switcher all assume it, and with no
  invitation flow in this delivery no user can legitimately reach a second workspace. Lifting it needs a switcher and
  invitations, both next delivery; a fork that needs it then lifts the rule.
- **25-member limit: keep it as the template default.** No member can join through the product in this delivery (no
  invitations), so the limit costs nothing today and is already in place when invitations arrive; 25 is the fork's
  beta number, not evidence for every project, so each fork tunes it. Assumption: no forked project needs more than 25
  members at launch.

### Out of Scope

- The client's own domains: legal matters and lawsuits, their phases and court calendar, contacts (people and
  companies), and sensitive-data encryption. They belong to that client, and the generic capabilities are cut free of
  them (PO-2). Source: triage S3, owner.
- Invitations: sending, the invitation route, e-mail delivery and the accept page. The fork has the table and plugin
  setting but no route or page (triage S5); the owner's rule sends what the fork lacks to the next delivery. As a
  consequence, adding a member through the product is also next delivery.
- More than one workspace per account and a workspace switcher (see recommendation above).
- Deleting a workspace or a member, workspace logo upload, billing. Members are archived, never deleted.
- Deleting a task: archive only.
- Sending reminders and generating recurring occurrences: both are stored only.
- Participants on restricted tasks beyond creator and assignee.
- Documents attached to notes, and notes as link targets: the fork attaches documents and links only to tasks and
  agenda entries (`lemind-mono/AGENTS.md`), so the owner's rule sends notes as a target to the next delivery.
- Preferences synced across devices, per-workspace preferences, and the display-name preference (full name versus
  username): there is no username field, so that option would have no visible effect (proposed).
- Telling "does not exist" apart from "belongs to another workspace": both show not-found on purpose (AC-13).
- A local edge proxy package (`dev-proxy`). Source: owner.
- The `.github` Claude workflows (`claude-code-review.yml`, `claude.yml`): not part of the template. Source: owner,
  2026-10-31 ("sem workflows .github").
- The Caddy edge compose (`docker-compose.edge.yml`, `Caddyfile`, `start:edge`): not in the template for now, next
  delivery. Source: owner, 2026-10-31 ("sem o compose de edge com Caddy por enquanto").

### Traceability

| Item | Capabilities |
| --- | --- |
| PO-1 | CAP-2, CAP-4, CAP-5, CAP-6, CAP-7, CAP-8, CAP-9, CAP-10, CAP-11, CAP-12, CAP-13, CAP-14, CAP-15, CAP-16 |
| PO-2 | CAP-18 |
| PO-3 | CAP-1, CAP-2, CAP-3, CAP-4 |
| PO-4 | CAP-9, CAP-17, CAP-19 |
| OBJ-1 | CAP-1, CAP-2, CAP-17 |
| OBJ-2 | CAP-18 |
| OBJ-3 | CAP-17, CAP-19 |
| OBJ-4 | CAP-3, CAP-6, CAP-7, CAP-8, CAP-9, CAP-10, CAP-11, CAP-12, CAP-13, CAP-14, CAP-15, CAP-16 |

### Open gaps

- OBJ-1 target time from clone to a signed-in seeded workspace, and its baseline — decided by: owner.
- OBJ-4 target and how rewrites are counted across forks — decided by: owner.
- Whether the workspace slug appears in the admin address; AC-13 holds either way — decided by: software-architect
  (triage).
- AC-22: does the fork have a role-change route and screen; if not, CAP-5 moves to the next delivery — decided by:
  spec-writer confirms, owner's rule applies.
- AC-25: does the fork's task visibility under workspaces match the meaning written here — decided by: spec-writer
  confirms, product-manager on mismatch.
- US-5: generic task type values in place of the fork's legal-practice ones — decided by: product-manager, from the
  list spec-writer reports.
- US-6: whether agenda entries and notes are read by every member or only the author — decided by: product-manager,
  from the fork's behavior spec-writer reports.
- AC-36: whether the 5 GiB quota counts per user or per workspace — decided by: product-manager, from the fork's unit
  spec-writer reports.
- US-8: taggable and linkable record types, and collections with saved views, without the client's types — decided by:
  product-manager, from the list spec-writer reports.
- AC-49: what the profile page lets the user change — decided by: spec-writer reports the fork's page.
- Any criterion here the triage does not record as built in the fork is confirmed by spec-writer against the fork's
  code; what the fork lacks moves to the next delivery under the owner's rule — decided by: spec-writer, then owner.

Assumptions (product-manager's, to be confirmed by the owner):

- The next forked projects need the same generic set as the fork (PO-1). Invalidated if a new fork removes a default
  domain.
- No forked project needs more than 25 members or a second workspace at launch. Invalidated if a fork's first users
  ask for either.
