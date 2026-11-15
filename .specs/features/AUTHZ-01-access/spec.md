---
feature: authz-01-access
adr: ADR-0003
source: issue #70 (auditoria de auth de 2026-11-14, achado M1) e o plano do dono no comentário da issue
status: Draft
---

# AUTHZ-01 · Papéis e permissões na família auth

Legenda: **Fato** = lido no código, com `caminho:linha` (relativo à raiz do tc96-mono, em `origin/main` @ 0fbf9f9); **Decidido** = escolhido pelo dono no plano da issue #70; **Decidido no PR** = escolhido na implementação, para uma consequência que o plano não cobre, e revisável no PR.

### Resumo

O plugin de organização do Better Auth está ligado e `members.role` existe, mas nenhum código decide quem pode o quê: `createAuth` passa `organization(options.organization ?? {})` e qualquer sessão gerencia usuários (regra provisória da #69). A autorização ganha um dono, a família auth, em três peças: o vocabulário de papéis e a matriz de permissões como dados, numa entrada nova do contrato (`@tc96/auth-schemas/access`); o controle de acesso do Better Auth montado dessa matriz, como padrão de `createAuth` (`@tc96/auth-config`); e uma macro `permission` em `authPlugin` (`@tc96/auth-api`), que as rotas de users passam a usar. Um teste falha quando um literal de papel aparece fora da entrada do contrato.

### Objetivos e não objetivos

- **Objetivos:**
  1. Os papéis `owner`, `admin` e `member` e a matriz de permissões vivem em um lugar só, `@tc96/auth-schemas/access`, isomórfico, só com `zod`.
  2. `createAuth` monta o controle de acesso do Better Auth dessa matriz, por padrão, com `allowUserToCreateOrganization: true` e `creatorRole: 'owner'`.
  3. Uma rota da api pede uma permissão com `{ permission: { resource, action } }`: 2xx com ela, 403 Problem Details sem ela ou sem organização ativa, 401 sem sessão.
  4. As rotas de users trocam a regra provisória da #69 ("qualquer sessão gerencia users") pela permissão `user:<ação>`.
  5. O admin mostra um estado claro de 403, em vez da tela de erro genérica, a quem não tem a permissão.
- **Não objetivos:**
  - Uma tela no admin para criar, escolher ou trocar de organização, ou para convidar membros (lacuna L1).
  - Papéis dinâmicos por organização (`dynamicAccessControl` do Better Auth).
  - Isolar `users` por organização: `users` é identidade entre tenants (limitação em Decisões).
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
| A coluna `members.role` | `@tc96/database` | **Fato:** `packages/infra/database/src/schemas/auth.ts:90`, `text().notNull().default('member')` |

### Fornece

**`@tc96/auth-schemas/access`** (entrada nova, plataforma `isomorphic`, só `zod`; **Decidido**):

| Arquivo | Exporta |
| --- | --- |
| `src/access/roles.ts` | `ROLES = ['owner', 'admin', 'member'] as const`, `roleSchema = z.enum(ROLES)`, o tipo `Role`, e `CREATOR_ROLE` (`'owner'`, o papel de quem cria uma organização) |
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

**`@tc96/auth-config`** (**Decidido**):

- `src/access-control.ts`: `accessControl = createAccessControl(STATEMENTS)` e `accessRoles`, um `accessControl.newRole(ROLE_GRANTS[role])` por papel de `ROLES`.
- `createAuth` liga o plugin com `organization({ ac: accessControl, roles: accessRoles, creatorRole: CREATOR_ROLE, allowUserToCreateOrganization: true, ...options.organization })`: o padrão vem da família, e o consumidor ainda sobrescreve qualquer chave por `options.organization`.
- **Decidido no PR:** uma sessão nova ativa a organização mais antiga de que o usuário é membro (`databaseHooks.session.create.before`), se ele tiver alguma e a sessão vier sem `activeOrganizationId`. Sem isso, cada login novo começa sem organização ativa e o dono de uma organização recebe 403 até chamar `setActiveOrganization`, que o admin não tem como chamar (L1). É a receita da documentação do Better Auth.

**`@tc96/auth-api`** (**Decidido**):

- `src/forbidden-problem.ts`: `forbiddenProblemSchema` e `forbiddenProblem(detail)`, RFC 9457 com `type: 'about:blank'`, `title: 'Forbidden'`, `status: 403` e um `detail` fixo por causa (`No active organization` ou `Missing permission <resource>:<action>`). O 403 é de quem já provou a sessão, então dizer a causa não vaza nada que ele não possa saber.
- A macro `permission: { resource, action }` ao lado de `auth`, em `transform` (antes da validação, como `auth`):
  - sem sessão: 401, o mesmo corpo de `auth`;
  - sessão sem `activeOrganizationId`: 403;
  - `auth.api.hasPermission({ headers, body: { permissions: { [resource]: [action] } } })` falso, ou o usuário já não é membro da organização ativa: 403;
  - outra falha do Better Auth: 500, nunca o handler;
  - com a permissão, `resolve` entrega `user` e `session`, como `auth`.
- Uma rota com `permission` não precisa de `auth: true`.

**`@tc96/api`** (**Decidido**): `POST /users`, `GET /users`, `GET /users/:id`, `PATCH /users/:id` e `DELETE /users/:id` pedem `user:create`, `user:list`, `user:read`, `user:update` e `user:delete`, e declaram `403: problemSchema`. `GET /me` continua só com `auth: true`. A api não passa `ac` nem `roles`: o padrão de `createAuth` já os traz.

**Invariantes:**

- Nenhum literal `'owner'`, `'admin'` ou `'member'` (com aspas simples ou duplas) em `apps/*/src/**` nem em `packages/**/src/**` fora de `packages/auth/schemas/src/access/`, salvo a allowlist do teste, cada entrada com o motivo.
- Os papéis montados por `createAuth` têm exatamente as permissões de `ROLE_GRANTS`, e `STATEMENTS` contém os `defaultStatements` do Better Auth: um upgrade que mude os padrões falha no teste de `@tc96/auth-config`.
- A macro responde 401 e 403 antes de validar o corpo: quem não tem a permissão nunca vê um 422.

### Decisões

- **Papéis:** `owner`, `admin` e `member`, os do Better Auth (**Decidido**).
- **Criar organização:** `allowUserToCreateOrganization: true`; quem cria vira `owner` (`creatorRole: 'owner'`) (**Decidido**). Hoje é o mesmo comportamento do padrão do plugin, agora explícito e testado.
- **Recurso `user`:** `list`, `read`, `create`, `update` e `delete`, concedido a `owner` e `admin` (**Decidido**).
- **Limitação registrada:** `users` é identidade entre tenants (uma linha por pessoa, não por organização). A permissão `user:*` vale pelo papel do usuário na organização ativa, mas age sobre todos os usuários do sistema: um `admin` de qualquer organização lista, edita e apaga qualquer usuário. Restringir aos membros da organização ativa pede uma decisão de produto e um filtro no `@tc96/users` (lacuna L3).
- **Usuário recém-cadastrado (Decidido no PR):** não tem organização nem organização ativa, então recebe 403 em `/users`. Ele pode, pela api, criar uma organização (`POST /api/auth/organization/create`) e vira o `owner` dela, com ela ativa na sessão. O admin não tem essa tela (L1).
- **O admin diante do 403 (Decidido no PR):** `listUsersFn` e `getUserFn` devolvem um marcador `forbidden` em vez de lançar, e as rotas `/users` e `/users/$id` mostram "Você não tem permissão para gerenciar usuários." com o motivo e o que fazer (pedir acesso a quem administra a organização, ou criar uma). Sem botão de tentar de novo: repetir não muda o papel.
- **e2e da #80:** o setup e as jornadas que veem a lista de usuários criam, pela api, uma organização para o usuário do teste (que vira `owner`); nunca SQL cru num spec.

### Critérios de aceitação

- AC-1: `@tc96/auth-schemas/access` existe, com plataforma `isomorphic`, importando só `zod`, com a lista de exports fixada em `test/entries.test.ts` e documentada no README; `roleCan` responde a matriz acima.
- AC-2: um teste falha quando um literal de papel aparece em `src/**` fora de `src/access/`; a allowlist tem `packages/infra/database/src/schemas/auth.ts` (o padrão da coluna `members.role`, que é infra e não importa contrato), `packages/infra/database/src/seeds/` (dados de dev que escrevem papéis) e `packages/tooling/e2e/src/web-servers.ts` (o nome do servidor `admin`, não um papel), cada uma com o motivo. As migrations (`drizzle/`) ficam fora de `src/` e por isso fora da varredura.
- AC-3: `createAuth` liga o controle de acesso por padrão, com `allowUserToCreateOrganization: true` e `creatorRole: 'owner'`; um teste de `@tc96/auth-config` prova que um `member` não cria convite e um `admin` cria, e que os papéis montados batem com `ROLE_GRANTS`.
- AC-4: uma sessão nova ativa a organização mais antiga do usuário; sem organização, a sessão fica sem `activeOrganizationId`.
- AC-5: a macro `permission` tem testes para 2xx, 403 Problem Details (sem a permissão e sem organização ativa) e 401 sem sessão; `test/entries.test.ts` e o README de `@tc96/auth-api` listam os exports novos.
- AC-6: as rotas de users usam `permission` e declaram 403; o teste da #69 passa a esperar 403 de um `member` e 2xx de um `admin`; o inventário de rotas continua passando.
- AC-7: o admin mostra o estado de 403 em `/users` e `/users/$id`, com teste.
- AC-8: `bun run check` verde, o runner de boundaries incluído.

### Alternativas consideradas

- **Papéis em `packages/core/*`** (como o `rbac/contracts.ts` do lemind): perdeu porque a autorização atravessa a api e seus clientes, e o AGENTS.md manda isso para uma família (item 7 de "Where new code goes"), com os shapes no `contract`.
- **A api passar `ac` e `roles` em `options.organization`** (o corpo da issue): perdeu para o plano do dono, que põe o padrão em `createAuth`; a api continua podendo sobrescrever pela mesma opção.
- **Uma regra do `@tc96/boundaries` em vez de um teste** para os literais de papel: perdeu porque a regra é da família auth, não do grafo de dependências; o teste fica no contrato que é dono do vocabulário.
- **Ler `members` direto na macro**: perdeu porque o sdk não importa `@tc96/database` como valor; `auth.api.hasPermission` já resolve o membro e o papel, ao custo de uma segunda leitura da sessão por request.

### Lacunas

- **L1:** o admin não cria, escolhe nem troca de organização, e não convida membros. Um usuário novo vê o 403 até criar uma organização pela api ou ser convidado. Feature própria.
- **L2:** os clientes (`@tc96/auth-hooks`) não têm `organizationClient({ ac, roles })`, então não checam permissão no navegador; a api é a única que decide.
- **L3:** `user:*` age sobre todos os usuários, não só os membros da organização ativa (limitação acima).
- **L4:** sair de uma organização não troca a organização ativa das outras sessões do usuário; a macro responde 403 nelas até um novo login ou `setActiveOrganization`.
