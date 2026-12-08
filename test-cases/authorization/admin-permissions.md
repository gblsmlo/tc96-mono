# Authorization · Permissões no admin

Origin: `.specs/features/AUTHZ-01-access/spec.md` (AC-5, AC-6, AC-7); `.specs/features/TASKS-01-tasks/spec.md` (AC-1, AC-6). A regra de router (skill `tanstack-router`, § 5.1): um 403 é um estado da tela, nunca um redirect nem o error boundary, e o guard do router não substitui a autorização da api.

| ID | Scenario | Origin | Type | Level | Priority | Tags | Proof |
| --- | --- | --- | --- | --- | --- | --- | --- |
| AUTHZ-DENY-01 | Um 403 do api numa leitura vira o estado `Forbidden`, sem lançar | AUTHZ-01 AC-7 | automated | integration | critical | smoke | `apps/admin/test/users.test.ts::listUsers > returns the forbidden state on a 403, without throwing, with its reason` |
| AUTHZ-DENY-02 | O motivo vem do `reason` do Problem Details, nunca do `detail` | AUTHZ-01 AC-7 | automated | unit | high | security | `apps/admin/test/users.test.ts::forbiddenFrom > reads the reason, not the detail` |
| AUTHZ-DENY-03 | Um corpo de 403 sem `reason` conhecido (`null` incluído) vira `unknown`, sem lançar | AUTHZ-01 AC-7 | automated | unit | high | regression | `apps/admin/test/users.test.ts::forbiddenFrom > maps an unexpected or a null body to unknown, without throwing` |
| AUTHZ-DENY-04 | Um 403 mostra a página "Sem permissão", nunca o error boundary | AUTHZ-01 AC-7, TASKS-01 AC-6 | automated | integration | critical | smoke | `apps/admin/test/pages.test.tsx::UsersPage > is the error page on a 403 for a role without the user grant, with no check-again button` |
| AUTHZ-DENY-05 | `no-organization` oferece "Verificar de novo" | AUTHZ-01 AC-7 | automated | integration | high | regression | `apps/admin/test/no-permission.test.tsx::NoPermission > no-organization: asks for an invitation, and offers to check again` |
| AUTHZ-DENY-06 | `missing-permission` não oferece "Verificar de novo" | AUTHZ-01 AC-7 | automated | integration | normal | regression | `apps/admin/test/no-permission.test.tsx::NoPermission > missing-permission: asks for access, with no check-again button, since only someone else changes a role` |
| AUTHZ-DENY-07 | Um 403 ao concluir uma task mostra o motivo ao lado da caixa, sem trocar a tela | TASKS-01 AC-6 | automated | e2e | normal | regression | |
| AUTHZ-DENY-08 | Um `member` que chama direto uma rota de users do api recebe 403, sem mudança no banco | AUTHZ-01 AC-6 | automated | integration | critical | smoke, security | `apps/api/test/users.test.ts::a member gets 403 Problem Details on every users route, even on another member's id, and nothing changes` |
| AUTHZ-DENY-09 | Um usuário sem organização recebe 403 `no-organization` nas rotas de users | AUTHZ-01 AC-5 | automated | e2e | high | security | `apps/playwright/src/auth/api-unauthenticated.e2e.ts::a signed-in user with no organization gets 403 no-organization on the users routes` |
| AUTHZ-DENY-10 | Um usuário de outra organização responde 404, nunca 403, em toda rota de users por id | AUTHZ-01 AC-6 | automated | integration | critical | smoke, security | `apps/api/test/users.test.ts::a user of another organization is 404 on read, update and delete, and absent from the list and the total` |
| AUTHZ-DENY-11 | Um `admin` gerencia outro membro da organização: o 403 começa no papel `member` | AUTHZ-01 AC-6 | automated | integration | high | regression | `apps/api/test/users.test.ts::an admin lists, changes and removes another member of its organization` |

## Lacunas

- AUTHZ-DENY-01: a prova é da tela de users. A de tasks (`apps/admin/test/tasks.test.ts::listTasks > returns the page, and the forbidden state on a 403`) junta dois cenários num teste só. Decide: quem mexer em `tasks.test.ts` da próxima vez.
- AUTHZ-DENY-07: não há prova. A caixa de concluir trata o 403 num handler de evento (`task-completed-toggle.tsx:19-30`), e o admin não tem preload de DOM. Nenhum papel produz esse 403: os três têm `task: ['list', 'read', 'create', 'update']` (`packages/auth/schemas/src/access/grants.ts:25-42`). O caminho é um e2e com um membro removido da organização depois de abrir `/tasks`, que mantém o cookie antigo (AUTHZ-01 AC-6), ou o preload de DOM no admin. Decide: dono do repositório.
