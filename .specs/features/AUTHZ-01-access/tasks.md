---
source: .specs/features/AUTHZ-01-access/spec.md
criteria: AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8
status: Draft
---

# AUTHZ-01 · Tarefas: papéis e permissões na família auth

Três fases, cada uma fechada com `bun run check` verde: a spec (PR 1), e o código e as consequências (PR 2, empilhado sobre o PR 1, com `Closes #70`).

### Fase 1 · A spec

- [ ] T1 Escrever `spec.md` e `tasks.md` desta feature — `.specs/features/AUTHZ-01-access/`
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

- [x] T5 [AC-4] Ativar uma organização do usuário numa sessão nova (`databaseHooks.session.create.before`): a mais antiga em que o papel gerencia algo, senão a mais antiga, por `createdAt` e `id` — `packages/auth/config/src/active-organization.ts`, `src/create-auth.ts`, `test/access.test.ts`
  - Depends on: T4
  - Done when: um login de quem tem organização traz `activeOrganizationId`, o de quem não tem, não; o teste com duas organizações e o desempate por `id` passam.

- [x] T6 [AC-5] Escrever `forbidden-problem.ts` e a macro `permission` em `authPlugin` — `packages/auth/api/src/forbidden-problem.ts`, `src/auth-plugin.ts`, `src/index.ts`, `package.json`, `test/entries.test.ts`, `test/permission.test.ts`, `README.md`
  - Depends on: T4
  - Done when: 2xx com a permissão (e o `organizationId`), 403 com `reason` sem ela e sem organização ativa, 401 sem sessão, e 401/403 antes de um 422.

- [x] T7 [AC-6] Trocar a regra provisória das rotas de users pela macro, declarar o 403, e mudar o teste da #69 para `member` 403 e `admin` 2xx — `apps/api/src/modules/users/index.ts`, `apps/api/test/users.test.ts`, `apps/api/test/test-auth.ts`, `apps/api/README.md`
  - Depends on: T6
  - Done when: `apps/api/test/users.test.ts` e `test/route-inventory.test.ts` passam.

- [x] T7b [AC-6] Restringir as rotas de users à organização ativa: `organizationId` no `resolve` da macro; `listUsers`, `getUserById`, `updateUser` e a contagem com `exists` em `members`; `createUser` com a linha de `members` (`DEFAULT_ROLE`) e `removeMember` no lugar de `deleteUser`, na transação do controller; 404 fora da organização, 409 para o último dono e para o próprio chamador — `packages/core/users/src/repository.ts`, `packages/core/users/test/*`, `packages/auth/api/src/auth-plugin.ts`, `apps/api/src/modules/users/index.ts`, `apps/api/src/modules/me/index.ts`, `apps/api/test/users.test.ts`, READMEs
  - Depends on: T7
  - Done when: um usuário de outra organização responde 404 em ler, alterar e remover e fica fora da lista e do total; o último dono responde 409 em `removeMember`; a sonda da revisão é um teste de regressão.

- [x] T7c [AC-6] Fechar os achados da re-revisão: a checagem da permissão nomeia a organização da sessão da macro (F1); só um dono tira ou altera um dono (F2); a trava de `removeMember` em ordem de `id` (F7); o teste do membro removido com o cookie antigo (F6); o scanner de comentários que respeita strings (F5) — `packages/auth/api/src/auth-plugin.ts`, `packages/core/users/src/repository.ts`, `apps/api/src/modules/users/index.ts`, `packages/auth/schemas/test/access-single-source.test.ts`, os testes
  - Depends on: T7b
  - Done when: o teste que troca a organização ativa no meio do pedido falha antes da correção e passa depois; um `admin` recebe 403 ao tirar ou alterar um `owner`.

- [x] T7d [AC-6] Tirar o e-mail do `PATCH /users` (L3b, a opção do dono: o e-mail sai do PATCH, decidida pelo dono em 2026-11-15): `updateUserBody` só com `name`, `.strict()`; `updateUser` sem `'email-taken'` e sem o savepoint; o `PATCH` sem o 409; o admin mostra o e-mail como texto, sem `checkEmailAvailableFn` — `packages/core/users/src/*`, `packages/core/users/test/*`, `apps/api/src/modules/users/index.ts`, `apps/api/test/users.test.ts`, `apps/admin/src/features/users/**`, `apps/admin/test/users.test.ts`, `apps/admin/test/user-edit-form.test.tsx`, READMEs, `AGENTS.md`
  - Depends on: T7c; precisa entrar antes da #95 (a redefinição de senha da #71, PR A)
  - Done when: um `PATCH` com `email` (sozinho ou com `name`) responde 422 e não muda a linha, inclusive o de um `admin` de A sobre quem é dono da B; o `PATCH` com `name` segue com escopo e com a regra do dono; o formulário do admin não tem campo de e-mail.

### Fase 3 · As consequências

- [x] T8 [P] [AC-7] Mostrar o estado de 403 no admin em `/users` e `/users/$id`, pelo `reason`; tratar 403 e 404 no salvamento, com retorno visível sempre; não lançar da checagem de e-mail num 403 — `apps/admin/src/features/users/api/*.ts`, `components/no-permission.tsx`, `components/user-edit-form.tsx`, `src/routes/_authed/users.index.tsx`, `users.$id.tsx`, `apps/admin/test/users.test.ts`, `apps/admin/test/no-permission.test.tsx`, `apps/admin/README.md`
  - Depends on: T7b
  - Done when: um 403 da api vira o estado "sem permissão", sem lançar, com um corpo inesperado ou `null` como `unknown`; qualquer outro erro ainda lança; `NoPermission` renderiza os dois motivos.

- [x] T9 [P] Ajustar o setup e2e e as jornadas da #80 que veem a lista de usuários: o usuário do teste cria uma organização pela api e vira `owner` — `packages/tooling/e2e/src/**`
  - Depends on: T7 e o merge da #80
  - Done when: `bun run test:e2e -- --grep @auth` passa; `cleanupUser` também apaga as organizações `e2e-*` sem membro.
  - Feito: a fixture `createOrganization`, o `cleanupUser` e o setup (o usuário da sessão é dono de uma organização, e o setup confere a lista no admin); `bun run test:e2e` passa. Depois do merge da #92 (as jornadas da #80): as jornadas 2 e 4 criam a organização pela api, a 1 vê "Sem permissão" antes e a lista depois de "Verificar de novo", a 6 ganha o caso 403 `no-organization` e a 7 lê o papel do contrato; `bun run test:e2e -- --grep @auth --repeat-each=3` passa, só com os `fixme` da #71 e da #93.

- [x] T10 [AC-8] Rodar `bun fmt` e `bun run check` — raiz
  - Depends on: T2–T9, T7b
  - Done when: `format:check`, `typecheck`, `test` e `test:tooling` terminam com código zero.
