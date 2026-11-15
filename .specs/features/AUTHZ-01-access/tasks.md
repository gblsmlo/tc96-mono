---
source: .specs/features/AUTHZ-01-access/spec.md
criteria: AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8
status: Draft
---

# AUTHZ-01 · Tarefas: papéis e permissões na família auth

Duas fases, fechadas cada uma com `bun run check` verde: a spec (PR 1) e o código (PR 2, empilhado sobre o PR 1, com `Closes #70`).

### Fase 1 · A spec

- [x] T1 Escrever `spec.md` e `tasks.md` desta feature — `.specs/features/AUTHZ-01-access/`
  - Depends on: none
  - Done when: o dono aceita o PR 1.

### Fase 2 · O contrato, o sdk e a api

- [x] T2 [AC-1] Criar a entrada `./access` de `@tc96/auth-schemas`: `roles.ts`, `statements.ts`, `grants.ts` e `index.ts` com `export *`; declarar `./access` em `exports` e `tc96.platform` como `isomorphic`; fixar os exports em `test/entries.test.ts`; testar `roleSchema` e `roleCan`; documentar no README — `packages/auth/schemas/src/access/*`, `package.json`, `test/entries.test.ts`, `test/access.test.ts`, `README.md`
  - Depends on: T1
  - Done when: `checkEntries` aceita `./access` com `values: ['zod']` e o `publicApi` fixado.

- [x] T3 [AC-2] Escrever o teste da fonte única: percorre `apps/*/src/**` e `packages/**/src/**` e falha em `/['"](owner|admin|member)['"]/` fora de `src/access/`, com a allowlist e os motivos — `packages/auth/schemas/test/access-single-source.test.ts`
  - Depends on: T2
  - Done when: o teste passa no repositório e falha num arquivo de fixture com `'admin'`.

- [x] T4 [AC-3] Montar `accessControl` e `accessRoles` de `STATEMENTS` e `ROLE_GRANTS` e ligá-los como padrão de `createAuth`, com `creatorRole: CREATOR_ROLE` e `allowUserToCreateOrganization: true` — `packages/auth/config/src/access-control.ts`, `src/create-auth.ts`, `src/index.ts`, `package.json`, `test/entries.test.ts`, `test/access.test.ts`, `README.md`
  - Depends on: T2
  - Done when: um `member` não cria convite e um `admin` cria; os papéis montados batem com `ROLE_GRANTS`; `STATEMENTS` contém os `defaultStatements` do Better Auth.

- [x] T5 [AC-4] Ativar a organização mais antiga do usuário numa sessão nova (`databaseHooks.session.create.before`) — `packages/auth/config/src/create-auth.ts`, `test/access.test.ts`
  - Depends on: T4
  - Done when: um login de quem tem organização traz `activeOrganizationId`; o de quem não tem, não.

- [x] T6 [AC-5] Escrever `forbidden-problem.ts` e a macro `permission` em `authPlugin` — `packages/auth/api/src/forbidden-problem.ts`, `src/auth-plugin.ts`, `src/index.ts`, `package.json`, `test/entries.test.ts`, `test/permission.test.ts`, `README.md`
  - Depends on: T4
  - Done when: 2xx com a permissão, 403 sem ela e sem organização ativa, 401 sem sessão, e 401/403 antes de um 422.

- [x] T7 [AC-6] Trocar a regra provisória das rotas de users pela macro, declarar o 403, e mudar o teste da #69 para `member` 403 e `admin` 2xx — `apps/api/src/modules/users/index.ts`, `apps/api/test/users.test.ts`, `apps/api/test/test-auth.ts`, `apps/api/README.md`
  - Depends on: T6
  - Done when: `apps/api/test/users.test.ts` e `test/route-inventory.test.ts` passam.

### Fase 3 · As consequências

- [x] T8 [P] [AC-7] Mostrar o estado de 403 no admin em `/users` e `/users/$id` — `apps/admin/src/features/users/api/*.ts`, `components/no-permission.tsx`, `src/routes/_authed/users.index.tsx`, `users.$id.tsx`, `apps/admin/test/users.test.ts`, `apps/admin/README.md`
  - Depends on: T7
  - Done when: um 403 da api vira o estado "sem permissão", sem lançar, e qualquer outro erro ainda lança.

- [ ] T9 [P] Ajustar o setup e2e e as jornadas da #80 que veem a lista de usuários: o usuário do teste cria uma organização pela api e vira `owner` — `packages/tooling/e2e/src/**`
  - Depends on: T7 e o merge da #80
  - Done when: `bun run test:e2e -- --grep @auth` passa.
  - Feito: a fixture `createOrganization` e o setup (o usuário da sessão é dono de uma organização, e o setup confere a lista no admin); `bun run test:e2e` passa. Falta: as jornadas da #80, quando ela for mergeada.

- [x] T10 [AC-8] Rodar `bun fmt` e `bun run check` — raiz
  - Depends on: T2–T9
  - Done when: `format:check`, `typecheck`, `test` e `test:tooling` terminam com código zero.
