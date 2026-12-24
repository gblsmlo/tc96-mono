# Decisions

One file per decision that changes how the project is built: a tool adopted
or dropped, a foundation changed, a rule broken on purpose. A decision is
never edited after it is accepted; a later one supersedes it.

- File name: `NNNN-short-title.md`, numbered in order (`0001-use-postgres.md`).
- Start from [_template.md](_template.md).
- A decision that changes a foundation follows
  [README.md § 5](../README.md#5-changing-a-foundation).

| # | Decision | Status | Date |
|---|---|---|---|
| [0016](0016-adopt-tc96-harness.md) | Adotar o harness tc96: mapas, foundations e stack projetados | proposed | 2026-12-20 |
| [0017](0017-lint-with-bun-lint.md) | O lint roda com `bun lint`, não com `oxlint` | accepted | 2026-12-20 |
| [0018](0018-stack-review-without-critical.md) | Revisão do stack sem achado crítico | accepted | 2026-12-20 |
| [0019](0019-moon-as-task-runner.md) | O moon é o responsável pelas tarefas | accepted | 2026-12-23 |
| [0020](0020-optional-native-apps.md) | Mobile em React Native e desktop em Tauri, opcionais por projeto | accepted | 2026-12-23 |
| [0021](0021-local-checks-follow-the-change.md) | A entrega confere na máquina só o que mudou | accepted | 2026-12-24 |
