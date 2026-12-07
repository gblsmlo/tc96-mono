# Tasks · As telas de tasks do admin

Origin: `.specs/features/TASKS-01-tasks/spec.md` (AC-6, e AC-1 do lado do admin). O isolamento entre organizações e o 403 já têm cenários próprios: NAV-ERROR-07 (task de outra organização) em [route-errors.md](../navigation/route-errors.md) e AUTHZ-DENY-07 (403 ao concluir) em [admin-permissions.md](../authorization/admin-permissions.md).

| ID | Scenario | Origin | Type | Level | Priority | Tags | Proof |
| --- | --- | --- | --- | --- | --- | --- | --- |
| TASKS-ADMIN-01 | A lista mostra as tasks da organização ativa sob o título, cada uma com o link para a própria tela | TASKS-01 AC-6 | automated | integration | high | regression | `apps/admin/test/pages.test.tsx::TasksPage > lists the tasks under the title, each linking to its own screen` |
| TASKS-ADMIN-02 | Uma organização sem task vê a página vazia, com o formulário para criar a primeira | TASKS-01 AC-6 | automated | integration | high | regression | `apps/admin/test/pages.test.tsx::TasksPage > is the empty page when the organization has no task, with the form to create the first` |
| TASKS-ADMIN-03 | Um 403 na lista mostra "Sem permissão" com o motivo, nunca o error boundary | TASKS-01 AC-6 | automated | integration | critical | security | `apps/admin/test/pages.test.tsx::TasksPage > is the error page on a 403, with the reason and the check-again button for no organization` |
| TASKS-ADMIN-04 | Uma task abre com o título como título da tela e o estado (em aberto ou concluída) | TASKS-01 AC-6 | automated | integration | normal | regression | `apps/admin/test/pages.test.tsx::TaskSinglePage > shows the task with its title as the screen title` |
| TASKS-ADMIN-05 | Criar uma task devolve a task criada, ou o estado sem permissão num 403 | TASKS-01 AC-6, AC-1 | automated | integration | high | regression | `apps/admin/test/tasks.test.ts::createTask > returns the created task, and the forbidden state on a 403` |
| TASKS-ADMIN-06 | Enviar o formulário cria a task, mostra o aviso e a task entra na lista | TASKS-01 AC-6 | automated | e2e | high | regression | `apps/playwright/src/tasks/create-task.e2e.ts::submitting the form creates the task, which the list shows from the api` |
| TASKS-ADMIN-07 | Marcar a caixa conclui a task, mostra o aviso e a tela recarrega com o que o api guardou | TASKS-01 AC-6 | automated | e2e | high | regression | `apps/playwright/src/tasks/complete-task.e2e.ts::ticking the box completes the task, and the screen shows what the api stored` |
| TASKS-ADMIN-08 | Uma escrita salva invalida as leituras de tasks | TASKS-01 AC-6 | automated | unit | high | regression | `apps/admin/test/tasks-lib.test.ts::tasksMutations > a saved change invalidates every tasks read` |
| TASKS-ADMIN-09 | Uma recusa (403, task de outra organização) não invalida nada | TASKS-01 AC-6 | automated | unit | normal | regression | `apps/admin/test/tasks-lib.test.ts::tasksMutations > a refusal (%s) invalidates nothing` |
| TASKS-ADMIN-10 | O link de uma task na lista abre a tela dela, com o título que o api guardou como título da tela | TASKS-01 AC-6 | automated | e2e | normal | regression | `apps/playwright/src/tasks/open-task.e2e.ts::a task's link opens its screen, titled with what the api stored` |
| TASKS-ADMIN-11 | Em `/tasks`, uma conta sem organização vê a página "Sem permissão" com o motivo, entregue pelo loader através do cache | TASKS-01 AC-6 | automated | e2e | high | security | `apps/playwright/src/tasks/no-organization.e2e.ts::an account with no organization sees "Sem permissão" on /tasks, with the reason` |
| TASKS-ADMIN-12 | Depois que a conta ganha uma organização, "Verificar de novo" troca o 403 guardado no cache pela tela de tasks | TASKS-01 AC-6 | automated | e2e | high | regression | `apps/playwright/src/tasks/no-organization.e2e.ts::"Verificar de novo" shows the tasks once the account has an organization` |

## Lacunas

- TASKS-ADMIN-05: um teste prova duas regras (a task criada e o 403), como AUTHZ-DENY-01 já anota para `listTasks`. Decide: quem mexer em `tasks.test.ts` da próxima vez.
- TASKS-ADMIN-06 e TASKS-ADMIN-07: cada título junta mais de uma regra (criar, avisar, listar; concluir, avisar, recarregar), e um spec prova todas. Decide: dono do repositório.
