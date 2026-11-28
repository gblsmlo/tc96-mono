---
feature: tasks-01-tasks
adr: ADR-0006
source: pedido do dono em 2026-11-28 (capacidade nova, primeira funcionalidade)
status: Draft
---

# TASKS-01 · Tasks da organização: listar, criar e concluir

Legenda: **Fato** = lido no código, com `caminho:linha` (relativo à raiz do tc96-mono, em `main` @ 8cd105e); **Decidido** = escolhido pelo dono no pedido.

### Resumo

`tasks` é uma capacidade nova (**Decidido**): uma família de domínio própria, `@tc96/tasks` em `packages/core/tasks`, como `@tc96/users`. A primeira funcionalidade: um membro da organização ativa lista as tasks dela, cria uma task com título e a marca como concluída ou não. Todo papel (`owner`, `admin`, `member`) pode as três ações (**Decidido**). A task tem título e concluída (**Decidido**); status, responsável e prazo ficam para as próximas funcionalidades.

### Capacidade e funcionalidade

- **Capacidade (Decidido):** `tasks`. É um substantivo do negócio, tem dados que nenhuma outra capacidade grava (a tabela `tasks`), tem regras próprias (título obrigatório, task só da organização dona) e sobrevive a um redesenho das telas.
- **Funcionalidade:** *um membro da organização ativa lista as tasks dela, cria uma com título e a marca como concluída ou não; está pronta quando as três rotas da api respondem por permissão e por organização, e o admin lista, cria e conclui.*
- **Outras capacidades:** nenhuma. `users` não muda; a organização vem da sessão (`organizationId` do macro `permission`), não de um import de `@tc96/users`.

### Objetivos e não objetivos

- **Objetivos:**
  1. Tabela de tenant `tasks` (`tenantTable`, RLS forçada) com `id`, `title`, `completed` e os timestamps.
  2. `@tc96/tasks`: contrato derivado dos schemas da tabela e repository `(db, input)` sempre filtrado por `organizationId`.
  3. Recurso `task` com as ações `list`, `create` e `update` na matriz de `@tc96/auth-schemas/access`, concedido aos três papéis.
  4. Rotas `GET /tasks`, `POST /tasks` e `PATCH /tasks/:id` na api, cada uma com `{ permission: { resource: 'task', action } }`, rodando o repository dentro de `withOrganization`.
  5. Página `/tasks` no admin: lista paginada, formulário de criar e alternar concluída.
- **Não objetivos:**
  - Apagar uma task, responsável, prazo, status além de concluída, ordenação e filtro: próximas funcionalidades.
  - Mostrar tasks na web.
  - Mover o client da api do admin para `features/core/`: tasks é o segundo consumidor dele, e o `api-client.ts` registra que ele sai de `features/users/` no terceiro (`REACT-ARCH-08`).

### Consome

| Item | De quem | Onde está definido |
| --- | --- | --- |
| `tenantTable`, `withOrganization`, `createTestDb({ role })`, `APP_ROLE` | `@tc96/database` | `packages/infra/database/README.md`, seção "Tabela de tenant" |
| `timestamps` | `@tc96/database` (interno) | `packages/infra/database/src/schemas/columns.ts` |
| macro `permission` e `forbiddenProblemSchema` | `@tc96/auth-api` | `apps/api/src/features/users/index.ts` (o padrão) |
| `STATEMENTS`, `ROLE_GRANTS` | `@tc96/auth-schemas/access` | `packages/auth/schemas/src/access/` |
| `createApiClient`, `forbiddenFrom`, `NoPermission` | `apps/admin/src/features/users` | `apps/admin/src/features/users/api/api-client.ts` |

### Fornece

- **`@tc96/tasks/contract`:** `createTaskBody` (`title`, aparado, 1 a 200), `updateTaskBody` (`title` e/ou `completed`, ao menos um), `taskResponse` (`id`, `title`, `completed`, `createdAt`, `updatedAt`; sem `organizationId`), `listTasksQuery` (`limit`, `offset`), `taskPage`, e o tipo inferido de cada um.
- **`@tc96/tasks`:** `createTask`, `listTasks`, `updateTask`, todas `(db, { organizationId, ... })`. `updateTask` devolve `undefined` para uma task de outra organização ou inexistente.
- **api:** `GET /tasks` → 200 `taskPage`; `POST /tasks` → 201 `taskResponse` com `Location`; `PATCH /tasks/:id` → 200 `taskResponse` ou 404. 401 sem sessão, 403 sem organização ativa, 422 para corpo inválido.
- **Invariantes:** uma task de outra organização nunca aparece, nunca muda e responde 404 (como em `users`); o repository filtra por `organizationId` e a RLS é a segunda linha; `taskResponse` decide o que sai, e um teste fixa a lista.

### Critérios de aceitação

- AC-1: `owner`, `admin` e `member` da organização ativa listam, criam e alteram tasks; sem sessão a rota responde 401, e sem organização ativa 403.
- AC-2: uma task criada numa organização não aparece na lista de outra, e `PATCH` nela a partir de outra organização responde 404 e não muda nada.
- AC-3: `POST /tasks` com título vazio, só espaços ou com mais de 200 caracteres responde 422; o título é gravado aparado.
- AC-4: `PATCH /tasks/:id` com `{ completed: true }` marca a task como concluída, e `{}` responde 422.
- AC-5: nenhuma resposta tem `organizationId`; o teste de campos públicos fixa a lista.
- AC-6: a página `/tasks` do admin lista a página, cria uma task e alterna concluída; um 403 mostra o estado sem permissão.
- AC-7: `bun run check` verde.

### Alternativas consideradas

- **Tasks como parte de `users`:** perdeu, porque uma task não é identidade; misturaria duas capacidades num pacote e no recurso `user` da matriz.
- **Uma família `packages/tasks/*` (contract, sdk, client), como auth:** perdeu por ora, porque nada de tasks roda fora da api além do que o admin já chama por Eden; o `AGENTS.md` manda começar por um domínio em `packages/core/<entidade>`.
- **Contrato escrito à mão, independente da tabela, e o acesso a dados atrás de uma porta implementada em `infra`:** é o modelo da skill `arch-monorepo` (`ARCH-05`, `ARCH-10`). Na entrega desta spec (`1fef42d`), ele contradizia duas regras registradas: o contrato estreitava os schemas do drizzle-zod, e `infra` nunca importava `domain`. A funcionalidade seguiu a regra do repositório e registrou o conflito. O dono decidiu a favor do modelo: a ADR-0011 inverteu o template, e o tasks foi refeito no formato novo (contrato à mão, `TasksGateway`, `createTaskStore` com `withOrganization`).
