---
feature: authz-01-access
adr: ADR-0003
source: issue #70 (auditoria de auth de 2026-11-14, achado M1), o plano do dono no comentário da issue, e as decisões do dono de 2026-11-15 sobre as revisões do PR #91
status: Draft
---

# AUTHZ-01 · Papéis e permissões na família auth

Legenda: **Fato** = lido no código, com `caminho:linha` (relativo à raiz do tc96-mono, em `origin/main` @ 0fbf9f9; o plano da issue foi auditado contra `origin/main` @ 7361c78); **Decidido** = escolhido pelo dono, no plano da issue #70 ou nas decisões de 2026-11-15; **Decidido no PR** = escolhido na implementação, para uma consequência que o plano não cobre, e revisável no PR.

### Resumo

O plugin de organização do Better Auth está ligado e `members.role` existe, mas nenhum código decide quem pode o quê: `createAuth` passa `organization(options.organization ?? {})` e qualquer sessão gerencia usuários (regra provisória da #69). A autorização ganha um dono, a família auth, em três peças: o vocabulário de papéis e a matriz de permissões como dados, numa entrada nova do contrato (`@tc96/auth-schemas/access`); o controle de acesso do Better Auth montado dessa matriz, como padrão de `createAuth` (`@tc96/auth-config`); e uma macro `permission` em `authPlugin` (`@tc96/auth-api`), que as rotas de users passam a usar. As rotas de users só alcançam os membros da organização ativa da sessão, e `DELETE /users/:id` tira o membro da organização em vez de apagar o usuário. Um teste falha quando um papel aparece escrito em código fora da entrada do contrato.

### Objetivos e não objetivos

- **Objetivos:**
  1. Os papéis `owner`, `admin` e `member` e a matriz de permissões vivem em um lugar só, `@tc96/auth-schemas/access`, isomórfico, só com `zod`.
  2. `createAuth` monta o controle de acesso do Better Auth dessa matriz, por padrão, com `allowUserToCreateOrganization: true` e `creatorRole: 'owner'`.
  3. Uma rota da api pede uma permissão com `{ permission: { resource, action } }`: 2xx com ela, 403 Problem Details sem ela ou sem organização ativa, 401 sem sessão; o handler recebe o `organizationId` da organização ativa.
  4. As rotas de users trocam a regra provisória da #69 ("qualquer sessão gerencia users") pela permissão `user:<ação>`, e só alcançam os membros da organização ativa.
  5. O admin mostra um estado claro de 403, em vez da tela de erro genérica, a quem não tem a permissão.
- **Não objetivos:**
  - Uma tela no admin para criar, escolher ou trocar de organização, ou para convidar membros (lacuna L1).
  - Papéis dinâmicos por organização (`dynamicAccessControl` do Better Auth).
  - Separar a identidade por organização (um `users` por tenant): a identidade continua uma só (lacuna L3b).
  - Um `organizationClient` com `ac` e `roles` em `@tc96/auth-hooks` (lacuna L2).

### Consome

| Item | De quem | Onde está definido |
| --- | --- | --- |
| `organization`, `OrganizationOptions` | `better-auth/plugins/organization` 1.7.14 | o catálogo da raiz (`package.json`, `catalog.better-auth`) |
| `createAccessControl`, `newRole` | `better-auth/plugins/access` 1.7.14 | **Fato:** existe no `exports` do pacote (`node_modules/better-auth/package.json`, `./plugins/access`) |
| `auth.api.hasPermission` (`POST /organization/has-permission`) | o plugin de organização | **Fato:** `node_modules/better-auth/dist/plugins/organization/organization.mjs`, `createHasPermission`: sem organização ativa responde 400, quem não é membro responde 401, senão `{ success: boolean }` |
| Os statements e papéis padrão | o plugin de organização | **Fato:** `node_modules/better-auth/dist/plugins/organization/access/statement.mjs` (`defaultStatements`, `ownerAc`, `adminAc`, `memberAc`) |
| `createAuth(db, options)` e `options.organization` | `@tc96/auth-config` | **Fato:** `packages/auth/config/src/create-auth.ts:56`, `organization(options.organization ?? {})` |
| `authPlugin(auth)` e a macro `auth` | `@tc96/auth-api` | `packages/auth/api/src/auth-plugin.ts` |
| As rotas de users e o teste da #69 | `@tc96/api` | **Fato:** `apps/api/src/modules/users/index.ts` (comentário "Provisional rule, until #70") e `apps/api/test/users.test.ts`, bloco "the provisional rule until #70" |
| O repositório de users | `@tc96/users` | **Fato:** `packages/core/users/src/repository.ts`: `listUsers`, `getUserById`, `updateUser` e `deleteUser` sem filtro de organização |
| As tabelas `members` e `users` | `@tc96/database` | **Fato:** `packages/infra/database/src/schemas/auth.ts:90`, `role: text().notNull().default('member')` |

### Fornece

**`@tc96/auth-schemas/access`** (entrada nova, plataforma `isomorphic`, só `zod`; **Decidido**):

| Arquivo | Exporta |
| --- | --- |
| `src/access/roles.ts` | `ROLES = ['owner', 'admin', 'member'] as const`, `roleSchema = z.enum(ROLES)`, o tipo `Role`, `CREATOR_ROLE` (`'owner'`, o papel de quem cria uma organização, e o que toda organização mantém) e `DEFAULT_ROLE` (`'member'`, o papel de quem a api acrescenta com `POST /users`) |
| `src/access/statements.ts` | `STATEMENTS`: os statements padrão do Better Auth (`organization`, `member`, `invitation`, `team`, `ac`) mais `user: ['list', 'read', 'create', 'update', 'delete']`, `as const`; os tipos `Resource`, `Action<R>` e `Permission` (`{ resource, action }`) |
| `src/access/grants.ts` | `ROLE_GRANTS`: o que cada papel pode, por recurso; `roleCan(role, resource, action): boolean` |
| `src/access/index.ts` | `export *` dos três |

A matriz (**Decidido**: `user` para `owner` e `admin`; o resto repete os papéis padrão do Better Auth):

| Recurso | `owner` | `admin` | `member` |
| --- | --- | --- | --- |
| `user` | `list`, `read`, `create`, `update`, `delete` | `list`, `read`, `create`, `update`, `delete` | nenhuma |
| `organization` | `update`, `delete` | `update` | nenhuma |
| `member` | `create`, `update`, `delete` | `create`, `update`, `delete` | nenhuma |
| `invitation` | `create`, `cancel` | `create`, `cancel` | nenhuma |
| `team` | `create`, `update`, `delete` | `create`, `update`, `delete` | nenhuma |
| `ac` | `create`, `read`, `update`, `delete` | `create`, `read`, `update`, `delete` | `read` |

**O significado das ações de `user`** (**Decidido**, 2026-11-15): agem só sobre os membros da organização ativa. `list` e `read` veem os membros; `create` cria o usuário e o acrescenta como membro; `update` muda a identidade de um membro; `delete` **tira o membro da organização** (a linha de `members`), nunca apaga o usuário. Os nomes das ações não mudam e nenhum recurso novo é criado: o significado fica escrito no doc do contrato e aqui.

A cópia dos statements padrão do Better Auth em `STATEMENTS` segue cada upgrade do Better Auth à mão; o teste de `@tc96/auth-config` falha quando eles divergem.

**`@tc96/auth-config`** (**Decidido**):

- `src/access-control.ts`: `accessControl = createAccessControl(STATEMENTS)` e `accessRoles`, um `accessControl.newRole(ROLE_GRANTS[role])` por papel de `ROLES`.
- `createAuth` liga o plugin com `organization({ ac: accessControl, roles: accessRoles, creatorRole: CREATOR_ROLE, allowUserToCreateOrganization: true, ...options.organization })`: o padrão vem da família, e o consumidor ainda sobrescreve qualquer chave por `options.organization` (testado com `allowUserToCreateOrganization: false`).
- **Decidido no PR:** uma sessão nova sem `activeOrganizationId` ativa uma organização do usuário (`databaseHooks.session.create.before`), se ele tiver alguma. Sem isso, cada login novo começa sem organização ativa e o dono de uma organização recebe 403 até chamar `setActiveOrganization`, que o admin não tem como chamar (L1). A escolha (`pickActiveMembership`): a participação mais antiga cujo papel gerencia algo (concede mais que `ac:read`: hoje `owner` e `admin`), senão a mais antiga; "mais antiga" é `createdAt`, depois `id`, então a escolha é determinística. Preferir um papel que gerencia evita que um `admin` que é `member` em outra organização caia, a cada login, onde toda rota responde 403. Um usuário que é só `member` em várias organizações cai na mais antiga (caso registrado em L1).

**`@tc96/auth-api`** (**Decidido**):

- `src/forbidden-problem.ts`: `forbiddenProblemSchema`, `forbiddenProblem(cause)` e `FORBIDDEN_REASONS`. RFC 9457 com `type: 'about:blank'`, `title: 'Forbidden'`, `status: 403`, o membro de extensão `reason` (`no-organization` ou `missing-permission`, legível por máquina; um cliente decide por ele, nunca pelo texto) e um `detail` fixo por causa (`No active organization` ou `Missing permission <resource>:<action>`). O 403 é de quem já provou a sessão, então dizer a causa não vaza nada que ele não possa saber.
- A macro `permission: { resource, action }` ao lado de `auth`, em `transform` (antes da validação, como `auth`):
  - sem sessão: 401, o mesmo corpo de `auth`;
  - sessão sem `activeOrganizationId`: 403 `no-organization`;
  - `auth.api.hasPermission({ headers, body: { organizationId, permissions: { [resource]: [action] } } })` falso, ou o 401 dele (o usuário já não é membro da organização ativa): 403 `missing-permission`. O `organizationId` vem do mesmo objeto de sessão que o `resolve` entrega ao handler: sem ele, o Better Auth lia a sessão de novo, e um `set-active` concorrente fazia a checagem olhar o papel de dono numa organização enquanto o handler rodava no escopo de outra, onde o usuário é só `member` (achado F1 da re-revisão; `apps/api/test/users.test.ts` vira a organização ativa logo depois da leitura da macro, e responde 403);
  - como a organização vai sempre nomeada no corpo, o 400 do `hasPermission` (sem organização ativa) não acontece; uma organização apagada entre a leitura da sessão e a checagem cai no 401 dele (não é membro), um 403 `missing-permission`;
  - outra falha do Better Auth: 500, nunca o handler;
  - com a permissão, `resolve` entrega `user`, `session` e `organizationId` (a organização ativa, por `Number()`).
- Uma rota com `permission` não precisa de `auth: true`.

**`@tc96/users`** (**Decidido**, 2026-11-15):

- `listUsers`, `getUserById`, `updateUser` e a contagem recebem `organizationId` e só alcançam quem é membro dela, por um `exists` correlacionado em `members` (do `@tc96/database/schemas`; o domínio pode importar infra).
- `createUser` cria o usuário e a linha de `members` com o papel que recebe; `removeMember` substitui `deleteUser`: apaga só a linha de `members` e devolve `'not-member'`, `'actor-not-member'` (quem pede saiu da organização entre a checagem e a leitura travada), `'owner-only'` ou `'last-owner'` quando não pode. `updateUser` e `removeMember` recebem `actorId` e `ownerRole`. Os três esperam a transação do chamador como `db`: o pacote nunca abre uma. `removeMember` trava as linhas de `members` da organização, e `updateUser` as do alvo e de quem pede (`for update`, em ordem de `id`, para todos travarem na mesma ordem), antes de conferir a regra do dono: a regra e a mudança veem os mesmos papéis. `updateUser` só troca o nome (L3b, **Decidido** pelo dono em 2026-11-15): o `patch` não tem e-mail, e por isso não há mais `'email-taken'` nem o savepoint que o servia. O `leave`, o `remove-member` e o `update-member-role` do próprio Better Auth não travam nada: uma chamada concorrente a eles ainda pode deixar uma organização sem dono.
- `getSessionUser(db, id)` lê a própria linha do usuário da sessão, sem escopo, para `GET /me` (que um usuário sem organização também chama).
- O pacote não conhece o vocabulário de papéis: o papel do novo membro e o papel de dono chegam como argumento (o domínio `users` não importa outra família).

**`@tc96/api`** (**Decidido**):

- `POST /users`, `GET /users`, `GET /users/:id`, `PATCH /users/:id` e `DELETE /users/:id` pedem `user:create`, `user:list`, `user:read`, `user:update` e `user:delete`, e declaram `403: forbiddenProblemSchema`. `GET /me` continua só com `auth: true`. A api não passa `ac` nem `roles`: o padrão de `createAuth` já os traz.
- Todas usam o `organizationId` da macro. Um usuário que não é membro da organização ativa responde **404**, nunca 403, então a existência não vaza (**Decidido**, 2026-11-15).
- `POST /users` cria o usuário e o membro numa transação aberta pelo controller, com `DEFAULT_ROLE` (`member`). **Decidido no PR:** o papel não vem do pedido. Subir um membro a `admin` é um ato explícito de quem administra (o `updateMemberRole` do Better Auth), e aceitar o papel no corpo deixaria um `admin` criar um `owner` por essa porta.
- `DELETE /users/:id` tira o membro da organização ativa (**Decidido**, 2026-11-15): apaga só a linha de `members` e responde 204; o usuário, as contas, as sessões e as outras participações ficam. Um não membro responde 404. O 409 Problem Details `Last owner` de `removeMember` fica para quem chama `removeMember` direto: pela rota, as duas regras abaixo já guardam o último dono. As sessões do membro removido continuam com a organização ativa antiga: a macro responde 403 nelas (o `hasPermission` não acha o membro), e o próximo login ativa outra organização dele, se houver.
- **Só um dono mexe num dono** (a regra do `remove-member` do próprio Better Auth, `crud-members.mjs`, sem decisão nova do dono, que pode mudá-la depois): `DELETE` e `PATCH` de um membro que tem `owner` respondem 403 Problem Details (`reason: 'missing-permission'`, `detail` `Missing permission user:<ação> on an owner`) quando quem pede não é `owner` na organização. Com essa regra e a de não tirar a si mesmo, a rota não alcança o último dono; o 409 `Last owner` fica para quem chama `removeMember` direto. Quem pede e já não é membro (removido entre a checagem da macro e a leitura travada) recebe 403 `missing-permission`.
- **`PATCH /users/:id` troca só o nome** (L3b, a opção do dono: o e-mail sai do PATCH, **Decidido** pelo dono em 2026-11-15): o corpo (`updateUserBody`, `.strict()`) não tem `email`, e um corpo com `email`, sozinho ou ao lado do `name`, responde 422 Problem Details sem mudar nada. O 409 `Email already in use` sai do `PATCH` e fica só no `POST`. A troca de e-mail passa a ser da própria pessoa, pelo `changeEmail` do Better Auth, com verificação, ligado pela #71 (PR A).
- **Decidido no PR:** ninguém tira a si mesmo por `DELETE /users/:id` (409 `Cannot remove yourself`). Sair é `POST /api/auth/organization/leave` do Better Auth, que tem a própria regra de último dono; manter uma porta só para sair evita que um `admin` se tranque fora da tela que está usando por engano.

**`@tc96/admin`** (**Decidido no PR**, com a revisão do admin):

- `listUsersFn`, `getUserFn` e `updateUserFn` devolvem o 403 como um valor `Forbidden`, com o `reason` lido do Problem Details de forma defensiva (`problem?.reason`): `no-organization`, `missing-permission`, ou `unknown` para qualquer outro corpo, `null` incluído. `updateUserFn` também devolve o 404 (o usuário saiu da organização) como valor.
- `NoPermission` é uma página: `<main>` com o `<h1>` "Sem permissão", a mensagem como `role="status"` (é o conteúdo, não um alerta), o motivo e o que fazer ("Peça um convite a quem administra uma organização", ou pedir acesso), e a dica "saia e entre de novo" para uma sessão de antes desta versão ou que perdeu a organização ativa. Só para `no-organization`, um botão "Verificar de novo" (`router.invalidate()`), que resolve depois de aceitar um convite.
- O formulário de edição mostra cada resultado com `role="alert"` (404, 403 e qualquer outra falha, por um `try/catch` no envio). Desde a decisão da L3b (2026-11-15), o e-mail aparece só como texto, com a nota "O e-mail só pode ser trocado pela própria pessoa.": sem campo, sem a checagem de disponibilidade (`checkEmailAvailableFn` saiu) e sem o tratamento do 409. `updateUserFn` manda só o nome.

**`@tc96/e2e`** (**Decidido no PR**): a fixture `createOrganization(request)` cria, pela api, uma organização da qual o usuário do `request` vira dono; o setup a usa para o usuário da sessão e confere a lista no admin. `cleanupUser(email)` passa a apagar também as organizações `e2e-*` que ficaram sem membro.

**Invariantes:**

- Nenhum papel escrito em código (`'owner'`, `"admin"`, `` `member` `` ou uma chave `{ owner: … }`, comentários à parte) em `apps/*/src/**` nem em `packages/**/src/**` fora de `packages/auth/schemas/src/access/`, salvo a allowlist do teste, cada entrada com o motivo e ainda existente.
- Os papéis montados por `createAuth` têm exatamente as permissões de `ROLE_GRANTS`, e `STATEMENTS` contém os `defaultStatements` do Better Auth: um upgrade que mude os padrões falha no teste de `@tc96/auth-config`.
- A macro responde 401 e 403 antes de validar o corpo: quem não tem a permissão nunca vê um 422.
- Uma rota de users nunca alcança um usuário fora da organização ativa: 404 em ler, alterar e remover, e fora da lista e do total.
- Uma organização nunca fica sem `owner` por `DELETE /users/:id`, e só um `owner` tira ou altera um `owner`.
- `PATCH /users/:id` nunca troca o e-mail de ninguém, nem o do próprio chamador: um `email` no corpo é 422 (L3b).
- A checagem da permissão e o escopo do handler nomeiam a mesma organização, lida uma vez só.

### Decisões

- **Papéis:** `owner`, `admin` e `member`, os do Better Auth (**Decidido**).
- **Criar organização:** `allowUserToCreateOrganization: true`; quem cria vira `owner` (`creatorRole: 'owner'`) (**Decidido**). Hoje é o mesmo comportamento do padrão do plugin, agora explícito e testado.
- **Recurso `user`:** `list`, `read`, `create`, `update` e `delete`, concedido a `owner` e `admin` (**Decidido**).
- **L3 corrigida neste PR (Decidido, 2026-11-15):** `users` é identidade entre tenants (uma linha por pessoa, não por organização). A permissão `user:*` vale pelo papel na organização ativa, e a ação também fica nela: as rotas só alcançam os membros da organização ativa, e quem está fora responde 404. Antes, um visitante qualquer se cadastrava, criava uma organização, virava `owner` e listava, renomeava e apagava usuários de outras organizações (a sonda da revisão, hoje um teste de regressão em `apps/api/test/users.test.ts`).
- **`DELETE` é remover o membro (Decidido, 2026-11-15)**, com 409 para o último `owner` e, **decidido no PR**, 409 para o próprio chamador.
- **O e-mail sai do `PATCH /users` (L3b, a opção do dono: o e-mail sai do PATCH, decidido em 2026-11-15):** só a própria pessoa troca o próprio e-mail, pelo `changeEmail` do Better Auth, com verificação. Ver a lacuna L3b.
- **Usuário recém-cadastrado (Decidido no PR):** não tem organização nem organização ativa, então recebe 403 `no-organization` em `/users`. Ele pode, pela api, criar uma organização (`POST /api/auth/organization/create`) e vira o `owner` dela, com ela ativa na sessão, ou ser convidado. O admin não tem essas telas (L1).
- **e2e da #80:** o setup e as jornadas que veem a lista de usuários criam, pela api, uma organização para o usuário do teste (que vira `owner`); nunca SQL cru num spec.

### Critérios de aceitação

- AC-1: `@tc96/auth-schemas/access` existe, com plataforma `isomorphic`, importando só `zod`, com a lista de exports fixada em `test/entries.test.ts` e documentada no README; `roleCan` responde a matriz acima; o doc do contrato diz o significado das ações de `user`.
- AC-2: um teste falha quando um papel aparece escrito em código em `src/**` fora de `src/access/` (literal em aspas simples, duplas ou crase, ou chave sem aspas; comentários removidos antes), fixando os próprios exemplos. A allowlist tem `packages/infra/database/src/schemas/auth.ts` (o padrão da coluna `members.role`, que é infra e não importa contrato), `packages/tooling/e2e/src/web-servers.ts` (o nome do servidor `admin`, não um papel) e `packages/tooling/boundaries/src/boundaries.ts` (uma chave `member` que é um workspace), cada uma com o motivo, e falha numa entrada que não existe mais. As migrations (`drizzle/`) ficam fora de `src/` e por isso fora da varredura.
- AC-3: `createAuth` liga o controle de acesso por padrão, com `allowUserToCreateOrganization: true` e `creatorRole: 'owner'`, e uma chave de `options.organization` vence o padrão; um teste de `@tc96/auth-config` prova que um `member` não cria convite e um `admin` cria, e que os papéis montados batem com `ROLE_GRANTS`.
- AC-4: uma sessão nova ativa a organização mais antiga em que o papel gerencia algo, senão a mais antiga, com desempate por `id`; sem organização, a sessão fica sem `activeOrganizationId`. Testado com duas organizações.
- AC-5: a macro `permission` tem testes para 2xx (com `organizationId`), 403 Problem Details com `reason` (sem a permissão e sem organização ativa) e 401 sem sessão; `test/entries.test.ts` e o README de `@tc96/auth-api` listam os exports novos.
- AC-6: as rotas de users usam `permission`, declaram 403 e só alcançam os membros da organização ativa; o teste da #69 passa a esperar 403 de um `member` e 2xx de um `admin`; um usuário de outra organização responde 404 em ler, alterar e remover e fica fora da lista e do total; só um `owner` tira ou altera um `owner` (403 para um `admin`), e o último `owner` responde 409 em `removeMember`; a sonda da revisão e a da re-revisão (a organização ativa trocada no meio do pedido) são testes de regressão; um membro removido recebe 403 `missing-permission` em toda rota de users com o cookie antigo, e `/me` segue 200; o inventário de rotas continua passando.
- AC-7: o admin mostra o estado de 403 em `/users` e `/users/$id` pelo `reason`, trata 403 e 404 no salvamento, e não lança da checagem de e-mail num 403, com testes (incluindo um corpo de 403 inesperado ou `null`, e a renderização de `NoPermission` para os dois motivos).
- AC-8: `bun run check` verde, o runner de boundaries incluído.

### Alternativas consideradas

- **Papéis em `packages/core/*`** (como o `rbac/contracts.ts` do lemind): perdeu porque a autorização atravessa a api e seus clientes, e o AGENTS.md manda isso para uma família (item 7 de "Where new code goes"), com os shapes no `contract`.
- **A api passar `ac` e `roles` em `options.organization`** (o corpo da issue): perdeu para o plano do dono, que põe o padrão em `createAuth`; a api continua podendo sobrescrever pela mesma opção.
- **Uma regra do `@tc96/boundaries` em vez de um teste** para os papéis escritos em código: perdeu porque a regra é da família auth, não do grafo de dependências; o teste fica no contrato que é dono do vocabulário.
- **Ler `members` direto na macro**: perdeu porque o sdk não importa `@tc96/database` como valor; `auth.api.hasPermission` já resolve o membro e o papel, ao custo de uma segunda leitura da sessão por request.
- **Responder 403 a um usuário de outra organização**: perdeu para o 404 (**Decidido**), que não confirma que o id existe.
- **`DELETE` apagar o usuário**: perdeu (**Decidido**) porque a identidade é compartilhada: apagar a linha de `users` tirava a pessoa de todas as organizações, com as contas e as sessões.
- **Um recurso novo (`membership`) para remover membros**: perdeu; o Better Auth já tem `member:delete` para o próprio endpoint, e `user:delete` com o significado escrito basta para a rota de users.

### Lacunas

- **L1:** o admin não cria, escolhe nem troca de organização, e não convida membros. Um usuário novo vê o 403 até criar uma organização pela api ou ser convidado; um usuário que é só `member` em várias organizações cai na mais antiga a cada login. Feature própria.
- **L2:** os clientes (`@tc96/auth-hooks`) não têm `organizationClient({ ac, roles })`, então não checam permissão no navegador; a api é a única que decide.
- **L3b:** a identidade é uma só. Era para uma decisão do dono **antes do merge da #71**, em três partes; a primeira está decidida, as outras seguem abertas:
  - **Alterar — Decidido (a opção do dono: o e-mail sai do PATCH, 2026-11-15, decidido pelo dono):** o e-mail sai do `PATCH /users`. O corpo do `PATCH` aceita só `name` e continua `.strict()`, então um `email` responde 422; o 409 `Email already in use` fica só no `POST`. Só a própria pessoa troca o próprio e-mail, pelo `changeEmail` do Better Auth, com verificação, que a #71 liga no PR A (#95); a tela de autoatendimento para isso é um passo seguinte, fora deste PR. Fecha o cenário mais grave: um `admin` da organização A trocava o e-mail de quem é membro simples de A e `owner` da B para um endereço que ele controla, pedia a redefinição de senha que a #71 traz e tomava a conta do dono da B. A opção do dono fica fora da lista original (está perto da (L3b-a), mas só para o e-mail), que era: (L3b-a) só o próprio usuário altera a identidade, e a organização altera só dados dela (um perfil por membro); (L3b-b) só alterar quem é membro de uma organização só, e recusar (409) quem está em mais de uma; (L3b-c) aceitar e registrar.
  - **Segue aberto, renomear:** um `admin` da organização A ainda renomeia uma identidade compartilhada (só o nome, risco baixo): quem também é membro da B aparece com o nome novo na B. A regra do dono vale (só um `owner` altera um `owner`).
  - **Segue aberto, ocupar um e-mail (achado F3 da re-revisão):** `POST /users` cria uma identidade sem senha para qualquer e-mail. Mallory cria `ceo@victim.com` na organização dela, e depois o cadastro do CEO de verdade falha com 422 `USER_ALREADY_EXISTS` e o login dele com 401. Opções: (a) o `POST` só acrescenta um usuário que já existe, ou manda um convite por e-mail (o fluxo de convite do Better Auth, que depende da #71); (b) o cadastro passa a ser fechado (por convite ou por domínio); (c) o `POST` fica só com o `owner`. Aguarda decisão do dono; hoje o `POST` segue como está.
  - **O oráculo de e-mail:** o 409 de e-mail em uso, agora só no `POST`, confirma que o e-mail existe em alguma organização. O cadastro aberto já entrega o mesmo oráculo (o Better Auth responde 422 `USER_ALREADY_EXISTS`), então fechá-lo só nas rotas de users custa pouco e protege pouco; fechá-lo de verdade passa pelo cadastro também.
- **L5:** a tabela `members` não tem índice único em `(organization_id, user_id)`: duas linhas do mesmo usuário na mesma organização são possíveis (o Better Auth confere antes de inserir, sem trava). Pede uma migration própria, fora deste PR.
- **L4:** sair de uma organização, ou ser tirado dela, não troca a organização ativa das outras sessões do usuário; a macro responde 403 nelas até um novo login ou `setActiveOrganization`.
