---
delivery: 2026-10-31-get-started-baseline
traces: [AC-01, AC-02, AC-03, AC-04, AC-05, AC-06, AC-07, AC-08, AC-09, AC-10, AC-11, AC-12, AC-13, AC-14, AC-15, AC-16, AC-17, AC-18, AC-19, AC-20, AC-21, AC-22, AC-23, AC-24, AC-25, AC-26, AC-27, AC-28, AC-29, AC-30, AC-31, AC-32, AC-33, AC-34, AC-35, AC-36, AC-37, AC-38, AC-39, AC-40, AC-41, AC-42, AC-43, AC-44, AC-45, AC-46, AC-47, AC-48, AC-49, AC-50, AC-51, AC-52, AC-53, AC-54, AC-55, AC-56, AC-57, AC-58, AC-59, AC-60, AC-61, AC-62, AC-63, AC-64, AC-65]
risk: security
status: Approved
---

### Proof by acceptance criterion

The PRD and amendment 001 together give 65 criteria. Rows marked † are changed or added by the amendment; their edge
sweep was rerun. No `AC-*` moves to the next delivery, and none waits on a gap.

| AC | Checks (layer) | Edges covered |
| --- | --- | --- |
| AC-01 | C117 (L4b), C161 (L5), C223 (L6.2) | empty (path `/`), boundary (query string kept), failure (no session) |
| AC-02 | C114 (L4a), C116 (L4a), C161 (L5) | boundary (path vs full admin URL), failure (wrong password) |
| AC-03 | C114 (L4a) | boundary (other port), empty, protocol-relative, `javascript:`, unparsable |
| AC-04 | C77 (L3a), C115 (L4a), C162 (L5) | empty name, invalid e-mail, failure (api error) |
| AC-05 | C118 (L4b), C163 (L5) | repetition (reopen after logout) |
| AC-06 | C78 (L3b), C119 (L4b), C162 (L5) | what already exists (no membership) |
| AC-07 | C25 (L2b), C125 (L4c) | accents, empty after normalizing, length cap, user edit stops it |
| AC-08 | C05 (L1c), C07 (L1c), C26 (L2b), C79 (L3b), C126 (L4c), C162 (L5) | boundary (1/2/48/49 chars, name 1/2 after trim) |
| AC-09 | C06 (L1c), C27 (L2b), C80 (L3b), C127 (L4c) | what already exists (taken), reserved |
| AC-10 | C28 (L2b), C81 (L3b), C128 (L4c) | repetition, concurrency |
| AC-11 | I07 (L2b), C82 (L3b), C120 (L4b), C132 (L4c), I72 (L6.1) | permission, order (no session or not ready before validation) |
| AC-12 | I07 (L2b), C82 (L3b), C120 (L4b) | failure (unresolved) |
| AC-13 | C33 (L2b), C38 (L2c), C44 (L2d), C49 (L2e), C53 (L2f), C63 (L2h), C69 (L2i), C73 (L2j), C90 (L3b), C97 (L3c), C100 (L3d), C106 (L3e), C107 (L3f), C111 (L3i), C199 (L3h), C121 (L4b), C147 (L4e), I70 (L6.1) | permission, what already exists (unknown vs foreign), boundary (id at and past the int4 range) |
| AC-14 | I02 (L1c), I03 (L1c), C44 (L2d), C53 (L2f), C97 (L3c), C100 (L3d) | permission, empty |
| AC-15 | C08 (L1c), C22 (L2a), C34 (L2b), C83 (L3b), C133 (L4d) | empty, repetition (unchanged blur), slug through any door |
| AC-16 | C34 (L2b), C84 (L3b), C134 (L4d) | permission |
| AC-17 | C29 (L2b), C85 (L3b), C135 (L4d) | repetition, time (next request) |
| AC-18 | C30 (L2b), C86 (L3b), C135 (L4d) | time (next request) |
| AC-19 | C23 (L2a), C87 (L3b), C136 (L4d) | every door (plugin path, route, screen) |
| AC-20 † | C24 (L2a), C31 (L2b), C88 (L3b), C137 (L4d) | boundary (one active owner beside an archived one, vs two active), lower and archive, every door |
| AC-21 | C21 (L2a) | boundary (24/25/26), archived counted |
| AC-22 † | C32 (L2b), C89 (L3b), C138 (L4d) | time (next request), permission (owner role per AC-55) |
| AC-23 | C09 (L1d), C10 (L1d), C11 (L1d), C12 (L1d), C39 (L2d), C91 (L3c), C141 (L4e) | boundary (interval, offsets, end), empty (no anchor), stored only |
| AC-24 | C40 (L2d), C92 (L3c), C142 (L4e) | what already exists (archived, other workspace, unknown) |
| AC-25 † | C172 (L1d), C41 (L2d), C175 (L2d), C61 (L2h), C181 (L2j), C93 (L3c), C186 (L3c), C192 (L3g), C208 (L4e) | default value, permission (list, open, change; restricted → not-found), reach through documents and links |
| AC-26 | C42 (L2d), C94 (L3c), C143 (L4e) | permission |
| AC-27 | C43 (L2d), C95 (L3c), I50 (L3f), C144 (L4e) | empty (default list), repetition, no delete door |
| AC-28 | C145 (L4e) | boundary (1 ms, now), time, closed statuses |
| AC-29 † | C48 (L2e), C96 (L3c), C146 (L4e) | permission (creator and assignee vs other member), order of addition, empty title, repetition |
| AC-30 | C13 (L1e), C50 (L2f), C51 (L2f), C98 (L3d), C148 (L4f) | boundary, repetition, time |
| AC-31 | C14 (L1e), C52 (L2f), C99 (L3d), C149 (L4f) | malformed body |
| AC-32 | C61 (L2h), C105 (L3e), C151 (L4g), C167 (L6) | permission |
| AC-33 | C17 (L1f), C59 (L2h), C179 (L2h), C189 (L3e), C152 (L4g), C210 (L4g) | failure (PUT fails, object missing at confirm) |
| AC-34 | C75 (L3a), C101 (L3e), C153 (L4g) | failure (no storage) |
| AC-35 | C16 (L1f), C62 (L2h), C102 (L3e), C154 (L4g) | unsafe url |
| AC-36 † | C15 (L1f), C58 (L2h), C178 (L2h), C180 (L2h), C103 (L3e), C155 (L4g), C220 (L6.1), C221 (L6.1), C222 (L6.1) | boundary (exactly 5 GiB, +1 byte), declared vs stored size, archived member's files counted, pending and links excluded, concurrency, failure (over-quota object deleted), repetition (open reservations capped), time (expired reservations swept, overwrite after confirm) |
| AC-37 | C60 (L2h), C104 (L3e) | permission, repetition |
| AC-38 † | C36 (L2c), C37 (L2c), C45 (L2d), C55 (L2f), C107 (L3f), C156 (L4h), C224 (L6.2) | empty (no change), each subject (task, entry, note), document not a subject |
| AC-39 | C67 (L2i), C108 (L3f), C139 (L4d) | permission |
| AC-40 | C18 (L1g), C66 (L2i), C109 (L3f), C140 (L4d) | case and spacing, concurrency, rename collision |
| AC-41 † | C46 (L2d), C68 (L2i), C110 (L3f), C113 (L3f), C157 (L4h), C159 (L4i), C227 (L6.2) | tasks and agenda filtered, notes and documents refused, boundary (20/21 tags), empty filter, foreign tag |
| AC-42 † | C20 (L1g), C71 (L2j), C181 (L2j), C111 (L3i), C202 (L3i), C158 (L4h), C225 (L6.2) | unreadable end hidden, self-link, repetition in either order, note end refused, other workspace |
| AC-43 † | C19 (L1g), C72 (L2j), C112 (L3i), C160 (L4i), C227 (L6.2) | another collection, another member, duplicate name |
| AC-44 | C129 (L4c), C228 (L6.4) | empty storage (defaults), time (reload) |
| AC-45 | C130 (L4c), C228 (L6.4) | failure (invalid JSON, blocked storage) |
| AC-46 | C122 (L4b) | failure |
| AC-47 | C123 (L4b), C147 (L4e), C150 (L4f) | what already exists (unknown id) |
| AC-48 | C124 (L4b), C134 (L4d) | permission |
| AC-49 † | C131 (L4c) | profile has no input |
| AC-50 | C35 (L2b), C47 (L2d), C56 (L2f), C65 (L2h), C70 (L2i), C74 (L2j), C164 (L5), C166 (L6), I81 (L6.3), I83 (L6.3) | empty (fresh clone, no storage) |
| AC-51 | C02 (L1a), C218 (L2a.1), C219 (L2a.2), C165 (L6) | empty (no storage, no Postgres for `test`) |
| AC-52 | C01 (L1a) | planted term |
| AC-53 | C03 (L1b), C04 (L1b) | each upward direction |
| AC-54 | C57 (L2g), C167 (L6) | — |
| AC-55 † | C168 (L1c), C173 (L2b), C184 (L3b), C203 (L4d) | permission (admin: grant owner, change owner, archive owner; owner allowed), within AC-20 |
| AC-56 † | C168 (L1c), C174 (L2b), C185 (L3b), C204 (L4d) | permission (member: archive, unarchive, role change) |
| AC-57 † | C169 (L1d), C39 (L2d), C187 (L3c), C205 (L4e) | each value, default when missing, client and unknown values refused |
| AC-58 † | C170 (L1d), C176 (L2d), C187 (L3c), C145 (L4e), C206 (L4e) | each value, default, `completedAt` stamped and cleared, overdue interplay, permission |
| AC-59 † | C171 (L1d), C177 (L2d), C187 (L3c), C207 (L4e) | each value, none by default, clear, permission |
| AC-60 † | C54 (L2f), C188 (L3d), C198 (L3h), C209 (L4f) | permission (read vs change, cancel, delete), archived member's records still listed |
| AC-61 † | C37 (L2c), C64 (L2h), C190 (L3f), C195 (L3g), C211 (L4h), C221 (L6.1) | file only after confirm, link on save, never-confirmed leaves none, removal, document not a subject |
| AC-62 † | I08 (L2c), I57 (L2c), C196 (L3h), C197 (L3h), C198 (L3h), C199 (L3h), C215 (L4j), C226 (L6.2) | permission, after delete (list, address), trail kept with a final `deleted` event, other workspace |
| AC-63 † | C191 (L3g), C192 (L3g), C193 (L3g), C194 (L3g), C216 (L3g), C217 (L3g), C214 (L4j), C167 (L6), C226 (L6.2) | permission (uploader, reader, non-reader), order (object before row), storage off (file vs link), failure (object delete → 502, commit after object delete → 500 then retry), pending file, what remains |
| AC-64 † | C182 (L2j), C200 (L3i), C212 (L4h) | permission (reads both ends vs not), both ends updated |
| AC-65 † | C183 (L2j), C201 (L3i), C213 (L4i) | permission (owner vs other member), duplicate name |

### ADR invariants

| ADR | Checks (layer) |
| --- | --- |
| ADR-0001 | I01 (L1a), I02 (L1c), I03 (L1c), I06 (L2a), C21 (L2a), C22 (L2a), I07 (L2b), C28 (L2b), C33 (L2b), C44 (L2d), C53 (L2f), C63 (L2h), C69 (L2i), C73 (L2j), I24 (L3b), C85 (L3b), C121 (L4b), I70 (L6.1), I72 (L6.1) |
| ADR-0002 | I01 (L1a), I04 (L1c), I05 (L1c), I08 (L2c), I09 (L2c), I57 (L2c), I58 (L2c), I14 (L2h), I15 (L2i), I16 (L2i), I17 (L2j), I18 (L2j), I27 (L3f), I50 (L3f), C225 (L6.2) |
| ADR-0003 | I10 (L2g), I11 (L2g), I12 (L2g), I13 (L2g), I48 (L2g), I49 (L2h), C178 (L2h), C179 (L2h), I25 (L3e), I26 (L3e), C101 (L3e), C102 (L3e), C189 (L3e), C191 (L3g), C194 (L3g), C216 (L3g), C220 (L6.1), C221 (L6.1), C222 (L6.1), I66 (L6.1), I67 (L6.1), I68 (L6.1), I69 (L6.1), C165 (L6), I42 (L6), I56 (L6) |
| ADR-0004 | I19 (L3a), I20 (L3a), I21 (L3a), I22 (L3a), C114 (L4a), I28 (L4a), C117 (L4b), C118 (L4b), I29 (L4b), C161 (L5), I73 (L6.1), I75 (L6.1), I76 (L6.2), I77 (L6.2), I78 (L6.2), C223 (L6.2) |
| ADR-0005 | I01 (L1a), I23 (L3a), I30 (L4b), I31 (L4b), I32 (L4b), I33 (L4b), I34 (L4b), I35 (L4b), I51 (L4b), I52 (L4b), I36 (L4d), I37 (L4e), I38 (L4f), I39 (L4g), I40 (L4h), I41 (L4i), I53 (L4j), I74 (L6.1), I79 (L6.2), C224 (L6.2) |
| ADR-0006 | I01 (L1a), I46 (L1c), I47 (L1c), C168 (L1c), C173 (L2b), C174 (L2b), I34 (L4b), I71 (L6.1) |
| ADR-0007 | C03 (L1b), C04 (L1b), I44 (L1b), I45 (L1b), C228 (L6.4), I85 (L6.4), I86 (L6.4), I87 (L6.4), I88 (L6.4) |
| ADR-0008 | I43 (L1a), C02 (L1a), I54 (L5), I55 (L5), I82 (L6.3), I83 (L6.3), I84 (L6.3) |

### Gates

| Gate | What | Level |
| --- | --- | --- |
| G1 | `bun run lint`, `vp check`, `bun run typecheck` clean on the layer's surface — on **every** layer's pull request, from L1a | static |
| G2 | `bun run test` green, every suite — on **every** layer's pull request, from L1a | unit · integration · component |
| G3 | devops-security reviews beside the reviewer on L2a, L2b, L2d, L2g, L2h, L3a, L3b, L3e, L3g, L4a, L4b, L6.1, L6.2 (auth, sessions, cookies, closed plugin surface, tenancy guard, task visibility, signed URLs, stored objects, rate limit by client address, auth proxy) | review |

Fast lane L2a.1 (no behavior change) adds I59 (production keeps scrypt), I60 (wrong password refused under the test
hasher), I61 (seeded users sign in) and I62 (root `bun run test` green three runs in a row) — owner, 2026-10-31.

Fast lane L2a.2 (no behavior change) adds C219 (the users package under budget, its seed test unchanged) and I63
(root `bun run test` green three runs in a row while another layer's tests run) — owner, 2026-10-31.

Fast lanes L6.1 to L6.4 take L6's code follow-ups out of it (owner, 2026-11-02, approved the same day):
- L6.1 (api hardening, G3) adds C220 to C222 and I66 to I75.
- L6.2 (admin hardening and follow-ups, G3) adds C223 to C227 and I76 to I80.
- L6.3 (test infrastructure, no behavior change) adds I81 to I84 and runs I63 to green. It measures C219 and
  reports it, not gated.
- L6.4 (design-system reconciliation, no behavior change) adds C228 and I85 to I88.

### Met when

Every row above has all its checks green on the feature branch, and the gates pass there.
- L6.5 (final G3 fixes, G3) adds C229, I89 and I90 (owner, 2026-11-02).
