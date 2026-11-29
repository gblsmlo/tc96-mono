---
source: .specs/features/TASKS-01-tasks/spec.md
criteria: AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7
status: Draft
---

# TASKS-01 · Tarefas: tasks da organização

A capacidade nasce inteira num passo: tabela, domínio, permissão, api e admin, fechada com `bun run check` verde.

### Fase 1 · Dados e domínio

- [x] T1 [AC-2, AC-5] Declarar a tabela `tasks` com `tenantTable` e os schemas do drizzle-zod; gerar a migration e a migration custom com `FORCE ROW LEVEL SECURITY` — `packages/infra/database/src/schemas/tasks.ts`, `src/schemas/index.ts`, `drizzle/`
  - Depends on: none
  - Done when: `test/drift.test.ts` e `test/tenancy.test.ts` passam com `tasks` fora da allowlist.

- [x] T2 [AC-2, AC-3, AC-4, AC-5] Criar `@tc96/tasks`: manifesto `tc96` (`family: tasks`, `kind: domain`), `contract.ts`, `repository.ts`, `index.ts`, README e os testes de contrato, de repository (como `APP_ROLE`, dentro de `withOrganization`) e de campos públicos — `packages/core/tasks/`
  - Depends on: T1
  - Done when: `bun test` do pacote passa e o teste de campos públicos falha com uma coluna nova.

### Fase 2 · Permissão e api

- [x] T3 [P] [AC-1] Acrescentar o recurso `task` (`list`, `create`, `update`) a `STATEMENTS` e aos três papéis em `ROLE_GRANTS`, com os testes da matriz — `packages/auth/schemas/src/access/`, `packages/auth/schemas/test/access.test.ts`, `packages/auth/config/test/access.test.ts`
  - Depends on: none
  - Done when: `roleCan(<papel>, 'task', <ação>)` é verdadeiro para os três papéis e as três ações.

- [x] T4 [AC-1, AC-2, AC-3, AC-4] Módulo `tasks` da api (`index.ts`, `model.ts`, `service.ts`), montado em `app.ts`, e `test/tasks.test.ts` com as duas organizações e o papel `member` — `apps/api/`
  - Depends on: T2, T3
  - Done when: os testes da api e o inventário de rotas passam.

### Fase 3 · Admin

- [x] T5 [AC-6] Feature `tasks` do admin (server functions de listar, criar e alterar; lista e formulário), rota `_authed/tasks.index.tsx`, link no cabeçalho e `test/tasks.test.ts` — `apps/admin/`
  - Depends on: T4
  - Done when: os testes do admin passam e o build regenera `routeTree.gen.ts` com `/tasks`.

### Fase 4 · Fechamento

- [x] T6 [AC-7] `bun install`, `bun run lint:generate`, `AGENTS.md` (layout) e `bun run check` — raiz
  - Depends on: T1 a T5
  - Done when: `format:check`, `typecheck`, `test` e `test:tooling` terminam com código zero.
