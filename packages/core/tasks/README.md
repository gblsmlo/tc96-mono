# @tc96/tasks

Tasks da organização: o contrato, a porta e os casos de uso (TASKS-01). Não conhece tabela, SQL, RLS, HTTP nem nenhum app. Importa só `zod`. O `@tc96/database/stores` implementa a porta (`createTaskStore`), e só a raiz de composição do api entrega um store aos casos de uso.

É o domínio de referência do template para uma tabela de organização (tenant); `@tc96/users` é o de identidade entre organizações.

## Arquivos

```
src/
  contract.ts     os schemas de cada porta (createTaskBody, updateTaskBody, taskResponse, listTasksQuery, taskPage),
                  escritos à mão, e o tipo inferido de cada um (Task, CreateTaskBody, UpdateTaskBody, ListTasksQuery, TaskPage)
  gateway.ts      a porta TasksGateway (create, list, update), o TaskScope e o TaskChanges
  use-cases.ts    createTask, listTasks, getTask, updateTask, no formato (porta, input), e createTasksUseCases(porta),
                  que os entrega já ligados à porta para o app.ts
  index.ts
test/
  contract.test.ts       os schemas sozinhos
  public-fields.test.ts  a lista de campos públicos
  use-cases.test.ts      os casos de uso sobre uma porta em memória
```

Não há `rules.ts`: a única regra (o título aparado, de 1 a 200) mora no contrato. O SQL e a RLS são provados pelo store, sobre PGlite como o role da aplicação, em `packages/infra/database/test/stores/tasks.test.ts`; o contrato contra a tabela, em `packages/infra/database/test/contracts.test.ts`.

## O contrato

- **O `taskResponse` decide o que sai:** `id`, `title`, `completed` e os timestamps. Fica de fora o `organizationId`, que quem chama já sabe pela sessão. O store seleciona exatamente essas chaves; o `public-fields.test.ts` fixa a lista, e o teste de drift da infra fixa o `organizationId` como a única coluna deixada de fora.
- **O corpo de alterar** aceita o título, o `completed`, ou os dois, e recusa `{}`. Só esses dois campos chegam à porta, pelo nome.

## O escopo da organização

Todo caso de uso recebe o `organizationId` da sessão, e a porta só responde sobre as tasks dessa organização: uma task de outra é `undefined`, como uma que não existe, e o api responde 404. Como o store isola o tenant não é assunto do domínio: ele abre `withOrganization` em cada chamada, e a política RLS é a segunda linha atrás do filtro dele.

Todo papel (`owner`, `admin`, `member`) tem as ações `task:list`, `task:create` e `task:update` (`@tc96/auth-schemas/access`). O `managesSomething` do `@tc96/auth-config` não conta `task`, para a sessão nova continuar preferindo a organização onde o papel gerencia algo.

Uma `withOrganization` por chamada impede um caso de uso com várias operações atômicas. Quando um aparecer, a porta ganha um `transaction`, como a de `users`.
