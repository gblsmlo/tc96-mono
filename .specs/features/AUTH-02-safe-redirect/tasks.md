---
source: .specs/features/AUTH-02-safe-redirect/spec.md
criteria: AC-1, AC-2, AC-3, AC-4, AC-5
status: Draft
---

# AUTH-02 · Tarefas: uma regra só para seguir o `?redirect=`

Uma fase só, fechada com `bun run check` verde e o PR da issue #73.

### Fase 1 · `safeRedirect` na família, no admin e na web

- [x] T1 [AC-1] Escrever `safeRedirect(value, appUrl)` com os testes de cada caso aceito e recusado — `packages/auth/actions/src/safe-redirect.ts`, `packages/auth/actions/test/safe-redirect.test.ts`
  - Depends on: none
  - Done when: os casos do AC-1 passam, e `blob:<admin>/…` (origem do admin) também cai na home.

- [x] T2 [AC-2] Exportar das duas entradas, fixar o export em `test/entries.test.ts`, provar as duas cópias iguais e atualizar o README — `packages/auth/actions/src/index.ts`, `src/server.ts`, `test/entries.test.ts`, `test/both-entries.test.ts`, `README.md`
  - Depends on: T1
  - Done when: `checkEntries` lista `safeRedirect` em `.` e `./server`, e os dois bundles respondem igual.

- [x] T3 [P] [AC-3] Fazer o `absoluteReturnTo` do admin delegar a `safeRedirect` — `apps/admin/src/features/auth/api/get-session.ts`, `apps/admin/README.md`
  - Depends on: T2
  - Done when: `apps/admin/test/session.test.ts` passa sem mudança.

- [x] T4 [P] [AC-4] Seguir o `?redirect=` nas páginas de auth da web — `apps/web/src/features/auth/lib/auth-redirect.ts`, `hooks/use-auth-redirect.ts`, `pages/*.tsx`, `apps/web/test/auth-redirect.test.ts`, `apps/web/test/auth-pages.test.tsx`
  - Depends on: T2
  - Done when: o teste das páginas cobre destino válido e `//evil.example`.

- [x] T5 [AC-5] Rodar `bun run check` — raiz
  - Depends on: T3, T4
  - Done when: `format:check`, `typecheck`, `test` e `test:tooling` terminam com código zero.
