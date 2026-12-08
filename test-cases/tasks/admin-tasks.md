# Tasks · As telas de tasks do admin

Origin: `.specs/features/TASKS-01-tasks/spec.md` (AC-6, e AC-1 do lado do admin). O isolamento entre organizações e o 403 já têm cenários próprios: NAV-ERROR-07 (task de outra organização) em [route-errors.md](../navigation/route-errors.md) e AUTHZ-DENY-07 (403 ao concluir) em [admin-permissions.md](../authorization/admin-permissions.md).

| ID | Scenario | Origin | Type | Level | Priority | Tags | Proof |
| --- | --- | --- | --- | --- | --- | --- | --- |
| TASKS-ADMIN-01 | A tela de tasks mostra o block Tasks sob o título, com o botão "Nova task" e a paginação em pt-BR | TASKS-01 AC-6 | automated | integration | high | regression | `apps/admin/test/pages.test.tsx::TasksPage > shows the tasks block under the title and the Nova task button, in pt-BR, with its pager` |
| TASKS-ADMIN-02 | Uma organização sem task vê o estado vazio do block, com o botão "Nova task" | TASKS-01 AC-6 | automated | integration | high | regression | `apps/admin/test/pages.test.tsx::TasksPage > shows the block's empty state when the organization has no task, with the Nova task button` |
| TASKS-ADMIN-03 | Um 403 na lista mostra "Sem permissão" com o motivo, nunca o error boundary | TASKS-01 AC-6 | automated | integration | critical | security | `apps/admin/test/pages.test.tsx::TasksPage > is the error page on a 403, with the reason and the check-again button for no organization` |
| TASKS-ADMIN-04 | Uma task abre com o título como título da tela e o estado (em aberto ou concluída) | TASKS-01 AC-6 | automated | integration | normal | regression | `apps/admin/test/pages.test.tsx::TaskSinglePage > shows the task with its title as the screen title` |
| TASKS-ADMIN-05 | Criar uma task devolve a task criada, ou o estado sem permissão num 403 | TASKS-01 AC-6, AC-1 | automated | integration | high | regression | `apps/admin/test/tasks.test.ts::createTask > returns the created task, and the forbidden state on a 403` |
| TASKS-ADMIN-06 | Criar pelo diálogo "Nova task" salva a task, mostra o aviso e a task entra na lista | TASKS-01 AC-6 | automated | e2e | high | regression | `apps/playwright/src/tasks/create-task.e2e.ts::the Nova task dialog creates the task, which the list shows from the api` |
| TASKS-ADMIN-07 | Mudar o status de uma task para Concluído conclui a task, mostra o aviso e a tela mostra o que o api guardou | TASKS-01 AC-6 | automated | e2e | high | regression | `apps/playwright/src/tasks/complete-task.e2e.ts::setting a task's status to Concluído completes it, and the screen shows what the api stored` |
| TASKS-ADMIN-08 | Uma escrita salva invalida as leituras de tasks | TASKS-01 AC-6 | automated | unit | high | regression | `apps/admin/test/tasks-lib.test.ts::tasksMutations > a saved change invalidates every tasks read` |
| TASKS-ADMIN-09 | Uma recusa (403, task de outra organização) não invalida nada | TASKS-01 AC-6 | automated | unit | normal | regression | `apps/admin/test/tasks-lib.test.ts::tasksMutations > a refusal (%s) invalidates nothing` |
| TASKS-ADMIN-10 | Uma task da lista abre na prévia, e "Abrir a task" leva à tela dela, com o título que o api guardou como título da tela | TASKS-01 AC-6 | automated | e2e | normal | regression | `apps/playwright/src/tasks/open-task.e2e.ts::a task opens in the preview, whose "Abrir a task" leads to its screen, titled with what the api stored` |
| TASKS-ADMIN-11 | Em `/tasks`, uma conta sem organização vê a página "Sem permissão" com o motivo, entregue pelo loader através do cache | TASKS-01 AC-6 | automated | e2e | high | security | `apps/playwright/src/tasks/no-organization.e2e.ts::an account with no organization sees "Sem permissão" on /tasks, with the reason` |
| TASKS-ADMIN-12 | Depois que a conta ganha uma organização, "Verificar de novo" troca o 403 guardado no cache pela tela de tasks | TASKS-01 AC-6 | automated | e2e | high | regression | `apps/playwright/src/tasks/no-organization.e2e.ts::"Verificar de novo" shows the tasks once the account has an organization` |

## Lacunas

- TASKS-ADMIN-05: um teste prova duas regras (a task criada e o 403), como AUTHZ-DENY-01 já anota para `listTasks`. Decide: quem mexer em `tasks.test.ts` da próxima vez.
- TASKS-ADMIN-06, TASKS-ADMIN-07 e TASKS-ADMIN-10: cada título junta mais de uma regra (criar, avisar, listar; concluir, avisar, mostrar; abrir a prévia, abrir a tela), e um spec prova todas (#118). Decide: dono do repositório.
