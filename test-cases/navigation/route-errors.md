# Navigation · Erros de rota e não encontrado

Origin: `docs/ARCHITECTURE.md`, seção 7 ("Uma página por estado": uma falha que o loader lança vira a página de erro com "Tentar de novo", pelo `errorComponent` da rota); a skill `tanstack-router` (`TSR-LOAD-09`: toda rota com loader tem `errorComponent` ou o router tem `defaultErrorComponent`; `TSR-LOAD-10`: a recuperação chama `router.invalidate()`). Os cenários `proposed` vêm da proposta de guard e redirect de 2026-12-05 (`defaultErrorComponent`).

| ID | Scenario | Origin | Type | Level | Priority | Tags | Proof |
| --- | --- | --- | --- | --- | --- | --- | --- |
| NAV-ERROR-01 | Toda rota do admin com `loader` declara um `errorComponent` | TSR-LOAD-09 | automated | unit | high | regression | |
| NAV-ERROR-02 | Uma rota sem `errorComponent` mostra a página de erro do router (`defaultErrorComponent`), com o vocabulário do admin | proposed | automated | integration | normal | regression | |
| NAV-ERROR-03 | Uma falha do api numa lista mostra a página de erro da feature com "Tentar de novo" | docs/ARCHITECTURE.md § 7 | automated | integration | critical | smoke | `apps/admin/test/pages.test.tsx::TaskErrorPage > a failure of the api offers to try again` |
| NAV-ERROR-04 | Uma falha inesperada do api (nem 403 nem 404) lança da server function, sem virar um estado vazio | docs/ARCHITECTURE.md § 7 | automated | integration | high | regression | `apps/admin/test/tasks.test.ts::listTasks > throws any other error` |
| NAV-ERROR-05 | "Tentar de novo" recarrega o loader pelo `router.invalidate()`, não só reseta o boundary | TSR-LOAD-10 | automated | e2e | normal | regression | |
| NAV-ERROR-06 | Um erro numa tela mantém o `AdminShell` com a navegação | docs/ARCHITECTURE.md § 7 | automated | e2e | normal | regression | |
| NAV-ERROR-07 | Uma task de outra organização mostra "não encontrada" com o link de volta para a lista | TASKS-01 AC-2 | automated | integration | high | security | `apps/admin/test/pages.test.tsx::TaskSinglePage > is the error page with the way back when the task is not of the organization` |
| NAV-ERROR-08 | Um id que não é inteiro positivo (`abc`, `0`, `-1`) vira não encontrado sem chamar o api | docs/ARCHITECTURE.md § 7 | automated | unit | normal | regression | |
| NAV-ERROR-09 | Um usuário que não é membro mostra "Usuário não encontrado." com o link de volta | AUTHZ-01 AC-6 | automated | integration | high | regression | `apps/admin/test/pages.test.tsx::UserSinglePage > is the error page with the way back when the user is not a member` |

## Lacunas

- NAV-ERROR-01: hoje só o probe da skill (`tanstack-review/scripts/probes.sh`, R14) verifica isso, e fora do gate. O caminho é um teste em `apps/admin/test/routes.test.ts` que lê cada arquivo de rota com `loader:` e exige `errorComponent:`, como o teste de `_authed/` já faz. Decide: dono do repositório.
- NAV-ERROR-02: depende da proposta (`defaultErrorComponent` em `apps/admin/src/router.tsx`, com uma página de erro sem capacidade). Decide: dono do repositório, ao aprovar a proposta.
- NAV-ERROR-05 e NAV-ERROR-06: o clique e a moldura só são provados no navegador. O e2e precisa de uma falha controlada do api numa rota de tela. Decide: dono do repositório.
- NAV-ERROR-08: em tasks, a leitura do id é `parseTaskId` (`apps/admin/src/features/tasks/lib/task-id.ts`), provada por `apps/admin/test/tasks-lib.test.ts::parseTaskId`; em users, ela continua no loader de `apps/admin/src/routes/_authed/users/$id.tsx`, sem teste. Decide: quem mexer em users da próxima vez.
