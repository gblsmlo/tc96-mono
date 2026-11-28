# @tc96/tasks

Tasks da organização: o contrato, as regras de negócio e o acesso a dados (TASKS-01). A tabela e os schemas Zod gerados dela são do `@tc96/database`; este pacote os estreita e acrescenta as regras. Não conhece HTTP nem nenhum app.

## Arquivos

```
src/
  contract.ts     os schemas de cada porta (createTaskBody, updateTaskBody, taskResponse, listTasksQuery, taskPage)
                  e o tipo inferido de cada um (Task, CreateTaskBody, UpdateTaskBody, ListTasksQuery, TaskPage)
  repository.ts   createTask, listTasks, updateTask
  index.ts
test/
  contract.test.ts       os schemas sozinhos
  repository.test.ts     as funções sobre um Postgres em memória, como o role da aplicação (a RLS vale), dentro de withOrganization
  public-fields.test.ts  a lista de campos públicos, e nenhuma função devolve campo fora do taskResponse
```

## De onde vem cada coisa

```
tasks ──► taskSelectSchema / taskInsertSchema / taskUpdateSchema      @tc96/database/schemas (drizzle-zod)
              │ .pick(), .extend(taskFieldRules), .omit({ organizationId })
              ▼
          taskResponse, createTaskBody, updateTaskBody                contract.ts
```

- **O `contract.ts` é a única fonte de schemas e tipos**, como no `@tc96/users`. Quem só precisa do tipo usa `import type`.
- **O `taskResponse` decide o que sai:** a linha inteira menos `organizationId`, que quem chama já sabe pela sessão. A lista fica fixada no `public-fields.test.ts`.
- **As regras de campo ficam no contrato:** o título é aparado e tem de 1 a 200 caracteres. O corpo de alterar aceita o título, o `completed`, ou os dois, e recusa `{}`.

## O escopo da organização

`tasks` é uma tabela de tenant (`tenantTable`). Toda função recebe o `organizationId` da sessão e filtra por ele, e quem chama roda a função dentro de `withOrganization(db, organizationId, (tx) => ...)` do `@tc96/database`, para a política RLS ser a segunda linha. Uma task de outra organização é `undefined`, como uma que não existe: a api responde 404, e a existência dela não vaza.

Todo papel (`owner`, `admin`, `member`) tem as ações `task:list`, `task:create` e `task:update` (`@tc96/auth-schemas/access`). O `managesSomething` do `@tc96/auth-config` não conta `task`, para a sessão nova continuar preferindo a organização onde o papel gerencia algo.
