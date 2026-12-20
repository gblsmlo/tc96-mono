# @tc96/database

O banco do tc96: as tabelas, os stores, as migrations, os seeds e o client. É a camada de persistência, sem regra de negócio. Os pacotes de `core` declaram as portas de que precisam e escrevem os próprios contratos. Os stores daqui implementam essas portas, importando do domínio só os tipos. Os apps abrem a conexão e entregam os stores aos casos de uso.

## Estrutura

```
drizzle.config.ts       drizzle-kit: schema ./src/schemas, saída ./drizzle
drizzle/                migrations, geradas pelo drizzle-kit; só andam para frente
Dockerfile              imagem de migração: roda db:migrate uma vez por deploy e sai
src/
  schemas/              as tabelas, sem Zod e sem driver
    auth.ts             sessions, accounts, verifications, organizations, members, invitations: as tabelas do Better Auth, tabelas drizzle comuns;
                        sign_in_attempts: as falhas de login por e-mail que a api conta
    tenancy.ts          tenantTable, APP_ROLE, ORGANIZATION_SETTING: o padrão de isolamento por organização
  stores/               os adaptadores das portas dos domínios: createUserStore (UsersGateway), createTaskStore (TasksGateway),
                        createSignInAttemptStore (as falhas de login que o createAuth conta),
                        createMembershipStore (as filiações em members, que o store de users usa na transação dele),
                        createOrganizationStore (os ids das organizações, que o store de jobs visita)
  clients/postgres.ts   createDb(url) e o tipo Database
  organization-scope.ts withOrganization: a transação que fixa a organização da request
  role-guard.ts         assertRowLevelSecurityApplies: a api não sobe com uma role que ignora a RLS
  seeds/                dados de desenvolvimento, com drizzle-seed; run.ts é o script db:seed
  testing.ts            PGlite migrado pelas migrations deste pacote; findTenantIsolationViolations
docker/init-roles.sql   cria os roles tc96_app e tc96_api no Postgres local do compose
test/
  drift.test.ts         falha se src/schemas mudou sem db:generate
  contracts.test.ts     os contratos à mão de @tc96/users e @tc96/tasks contra as tabelas: chave, tipo, nulidade e as
                        colunas deixadas de fora
  stores/               cada store com os casos de uso reais do domínio, sobre PGlite; o de users prova o for update
                        pelo SQL capturado, o de tasks roda como o role da aplicação (a RLS vale)
  seed.test.ts          o seed cabe na tabela e passa no createUserBody do domínio
  testing.test.ts       o banco de teste sai das migrations, em snake_case
  tenancy.test.ts       o padrão de isolamento: o verificador sobre o schema e o acesso entre organizações
  role-guard.test.ts    a guarda de boot: cada role que ignora a RLS é recusada, a da aplicação passa
```

## O que exporta

| Import | Export | O que é |
| --- | --- | --- |
| `@tc96/database` | `createDb(url)` | o client de produção: Bun SQL, todas as tabelas, colunas em snake_case |
| | `Database` | o tipo que os stores e o `createAuth` recebem; nenhum domínio o vê |
| `@tc96/database/schemas` | `users` | a tabela de usuários; só `drizzle-orm/pg-core` |
| | `tasks` | a tabela de tenant das tasks (TASKS-01), com `tenantTable`; o `FORCE ROW LEVEL SECURITY` vem da migration `0005_tasks_force_rls.sql` |
| | `sessions`, `accounts`, `verifications`, `organizations`, `members`, `invitations` | as tabelas do Better Auth (com o plugin de organizações), declaradas aqui como tabelas drizzle comuns, sem depender de nenhum `@tc96/auth-*`. `users` é o usuário dele também, com `email_verified` e `image`. Sem schema Zod: o Better Auth valida as próprias rotas e nenhum contrato lê essas linhas, que guardam tokens e o hash da senha |
| `@tc96/database/stores` | `createUserStore(db, createMembershipStore)`, `createTaskStore(db)` | os adaptadores: o `UsersGateway` de `@tc96/users` e o `TasksGateway` de `@tc96/tasks`. Selecionam só as colunas públicas, pelo nome (`satisfies Record<keyof User, PgColumn>`); o de users recebe do auth as filiações (`insertMembership`, `lockMemberships` com o `for update`, `deleteMembership`) e não grava `members`, o de tasks abre `withOrganization` em cada chamada |
| `@tc96/database/schemas` | `signInAttempts` | `sign_in_attempts`: uma linha por login recusado com 401 (`email` normalizado, `attempted_at`), com índice em (`email`, `attempted_at`) e em `attempted_at`. Não é tabela de tenant: é escrita antes de se saber o usuário ou a organização (um e-mail desconhecido também falha) e não guarda id de usuário nem de organização; fica na allowlist `notTenantOwned`. Só o role da aplicação a lê e grava (os grants padrão do `0003_app_role.sql`) |
| `@tc96/database/stores` | `createMembershipStore(tx)` | as filiações em `members`, tabela do auth: `insertMembership`, `lockMemberships` (`for update`, na ordem de `members.id`) e `deleteMembership`. O único escritor de `members` além do Better Auth; implementa pelo formato a parte de filiações do `UsersTransaction` de `@tc96/users`, e dá o `memberOf`, o filtro por organização das consultas do store de users |
| `@tc96/database/stores` | `createOrganizationStore(db)`, `createJobStore(db, organizations)`, `createActivityStore(db)` | `ids()` lê `organizations`, tabela do auth, para o `claim` e o `purgeDone` do store de jobs. O store de activity não lê `users`: o nome do autor vem do `getUserNames` de `@tc96/users`. Só o dono de uma tabela a importa (`test/stores/organization-filter.test.ts`) |
| `@tc96/database/stores` | `createSignInAttemptStore(db)` | as falhas de login da api: `countFailuresSince(email, since)` e `recordFailure(email, at, forgetBefore)`, que apaga toda linha anterior a `forgetBefore` antes de gravar, então a tabela guarda só a última janela de 15 minutos. Implementa pelo formato a porta `signInAttempts` do `createAuth` de `@tc96/auth-config` (infra não importa sdk) |
| `@tc96/database/seeds` | `seedUsers(db, count?)` | os dados de desenvolvimento, para o script e para os testes |
| `@tc96/database/tenancy` | `tenantTable`, `APP_ROLE`, `ORGANIZATION_SETTING` | o wrapper que declara uma tabela de tenant (ver abaixo); só `drizzle-orm` e `drizzle-orm/pg-core` |
| `@tc96/database` | `withOrganization(db, organizationId, run)` | abre a transação com `app.organization_id` fixado, para a RLS ver só aquela organização |
| | `assertRowLevelSecurityApplies(db)`, `findRowLevelSecurityBypasses(db)` | a guarda de boot: recusa a conexão cuja role ignora a RLS (superusuário, `BYPASSRLS`, dona de tabela de tenant); a segunda devolve os motivos, `[]` quando a RLS vale |
| `@tc96/database/testing` | `createTestDb({ role? })` | um Postgres em memória (PGlite) com as migrations aplicadas; `role: APP_ROLE` roda a sessão como o role da aplicação, que a RLS vale |
| | `findTenantIsolationViolations(db, schema, { notTenantOwned })` | as violações do padrão de isolamento, uma mensagem cada; `[]` quando o padrão vale |

Importar o pacote não abre conexão. Quem chama `createDb` é a raiz de composição do app, com a URL do próprio env:

```ts
// apps/api/src/index.ts
const app = createApiApp({ db: createDb(env.DATABASE_URL) })
```

## Como uma tabela muda

1. Mude a tabela em `src/schemas/`.
2. `bun run db:generate` escreve a migration em `drizzle/`. Sem esse passo, `test/drift.test.ts` falha.
3. `bun run db:migrate` aplica no banco local.
4. `test/contracts.test.ts` falha até alguém decidir sobre a coluna nova: ela entra no contrato do domínio (escrito à mão, em `packages/core/<entidade>/src/contract.ts`) e na seleção do store, ou entra na lista das colunas deixadas de fora.

Uma tabela de auth (`src/schemas/auth.ts`) muda do mesmo jeito: personalizar uma delas (uma coluna nova em `organizations`, por exemplo) é editar o drizzle e rodar `db:generate`, sem fábrica nem pacote de fora. O Better Auth confere as tabelas contra o que grava na primeira consulta, então uma coluna que ele exige e sumiu faz falhar os testes de `@tc96/auth-config` e `@tc96/auth-api`. Nunca `npx auth generate` nem `auth migrate`.

Nunca escreva SQL de rollback à mão. Para desfazer, mude o schema e gere uma migration que reverte. Uma mudança incompatível sai em etapas: adicionar o formato novo, preencher, migrar quem lê, remover o antigo.

## Tabela de tenant

Uma tabela que pertence a uma organização entra no isolamento com uma declaração e uma migration:

1. Declare com `tenantTable` no lugar de `pgTable`. Ele acrescenta `organizationId` (`integer not null`, FK para `organizations` com cascade), o índice e a política RLS `<tabela>_tenant_isolation`, que compara `organization_id` com o `app.organization_id` da transação:

   ```ts
   import { integer, text } from 'drizzle-orm/pg-core'
   import { tenantTable } from '@tc96/database/tenancy'

   export const leads = tenantTable('leads', { id: integer().primaryKey().generatedAlwaysAsIdentity(), name: text().notNull() })
   ```

2. `bun run db:generate` escreve a tabela, o índice e o `ENABLE ROW LEVEL SECURITY`. O drizzle-kit não gera o `FORCE`: `bun run db:generate -- --custom --name=leads_force_rls` e escreva `ALTER TABLE "leads" FORCE ROW LEVEL SECURITY;` na migration vazia.
3. O store da tabela (`src/stores/`) abre `withOrganization(db, organizationId, (tx) => ...)` em cada chamada e continua filtrando por `organizationId`; a RLS é a segunda linha. O domínio e a api não sabem do helper. Uma query fora dele não vê nenhuma linha de tenant e não grava: o isolamento falha fechado. Veja `src/stores/tasks.ts`.
4. Uma tabela que não é de tenant (identidade, Better Auth) entra na allowlist `notTenantOwned` de `test/tenancy.test.ts`, com o motivo. Tabela de negócio não entra nela.

`members` e `invitations` têm `organization_id` e mesmo assim ficam fora do RLS: o Better Auth as lê antes de haver organização ativa (as organizações de quem entra, o convite de quem ainda não é membro). O isolamento delas é o filtro por `organizationId` dos stores, e `test/stores/organization-filter.test.ts` captura o SQL de cada método e roda cada um contra duas organizações que dividem um usuário: falha quando um comando nelas perde o filtro, o alarga com um `or` ou toca uma linha da outra organização. A decisão e as alternativas estão na [ADR 0014](../../../docs/architecture/decisions/0014-members-invitations-outside-rls.md).

`teams` e `team_members` (os workspaces, o `team` do Better Auth) também ficam fora do RLS: o Better Auth as lê pelo adapter dele, e a lista de workspaces de uma pessoa atravessa organizações. O isolamento delas é o do plugin, que busca cada workspace junto com a organização e confere que quem pede é membro dela; os testes de `@tc96/auth-config` provam isso com duas organizações, e nenhum store do template toca essas tabelas. A decisão está na [ADR 0015](../../../docs/architecture/decisions/0015-workspaces-as-teams-and-platform-admin.md).

As colunas `role`, `banned`, `ban_reason` e `ban_expires` de `users` são do plugin `admin` do Better Auth: o papel da plataforma, acima das organizações, e o banimento. Nenhuma rota dá o papel de admin da plataforma; quem opera o banco o dá com `update users set role = 'admin' where email = '<e-mail>'`, e a pessoa entra de novo.

O que `findTenantIsolationViolations` verifica em cada tabela fora da allowlist, e `test/tenancy.test.ts` espera `[]`:

- as tabelas do schema e as do banco migrado são as mesmas (pega tabela criada só por SQL);
- coluna `organization_id` `integer not null`, FK para `organizations` com cascade e um índice que começa nela;
- `ENABLE` e `FORCE ROW LEVEL SECURITY`;
- exatamente uma política permissiva, `FOR ALL`, com o predicado do `tenantTable` no `USING` e no `WITH CHECK` (uma segunda política, como `USING (true)`, abre a tabela por OR). O predicado de referência é escrito como fonte e o próprio servidor o devolve na forma que imprime, numa tabela temporária: a comparação não depende de como uma versão do Postgres escreve casts e parênteses;
- `tc96_app` com `SELECT`, `INSERT`, `UPDATE` e `DELETE`;
- cada entrada da allowlist é uma tabela do schema e tem motivo.

O mesmo teste prova o comportamento numa tabela-sonda, como `tc96_app` (não superusuário: o PGlite roda como superusuário, que ignora a RLS): leitura, `update` e `delete` de outra organização não tocam nenhuma linha, com e sem o predicado; `insert` em outra organização e a troca de `organizationId` são rejeitados com `42501`; fora de `withOrganization` nada aparece. Quem usa `tenantTable` no próprio schema chama o mesmo verificador, passando o schema e a própria allowlist, e roda os testes de repositório com `createTestDb({ role: APP_ROLE })`.

### Roles

- A migration `0003_app_role.sql` cria `tc96_app` (`NOLOGIN`) com os grants. A api conecta como um role que herda dele e não é dono nem superusuário, por exemplo `tc96_api`; o dono roda as migrations e o seed.
- O dono das migrations precisa de `CREATEROLE`: o `0003_app_role.sql` cria o role `tc96_app` se ele não existir.
- Local: o compose monta `docker/init-roles.sql`, que cria `tc96_api`. O init só roda com volume vazio: quem já tem o banco roda `docker compose down -v`.
- Produção: o operador roda uma vez `CREATE ROLE tc96_api LOGIN PASSWORD '…' IN ROLE tc96_app;`. A senha não entra em migration.
- Backfill: num Postgres gerenciado o dono das migrations não é superusuário, e com `FORCE` ele não vê as linhas de uma tabela de tenant. O backfill faz `set_config('app.organization_id', ..., true)` por organização ou usa um role com `BYPASSRLS`.
- A api confere a conexão no boot (`assertRowLevelSecurityApplies`, logo depois do `createDb`) e não sobe se a role com que ela autenticou (`session_user`) ou a role em uso (`current_user`) for superusuário, tiver `BYPASSRLS` ou for dona de uma tabela com RLS, nem se for membro de uma role assim (um membro faz `SET ROLE` para ela, com ou sem `INHERIT`). Um `DATABASE_URL` com o usuário `postgres` para no boot com o motivo, inclusive com `?options=-c role=tc96_api`: a conexão voltaria a `postgres` com `RESET ROLE`. A conferência é só no boot: uma role mudada com a api no ar só é vista no próximo boot.
- Os default privileges do `0003` valem para tabelas criadas pelo role que rodou a migration; se as migrations passarem a rodar com outro usuário, a checagem de `tc96_app` do verificador falha.
- Roles são globais no cluster: dois produtos no mesmo cluster disputam o nome `tc96_app`.

## Rodando

```bash
cp .env.example .env    # DATABASE_URL e NODE_ENV=development
bun run db:generate     # drizzle-kit generate
bun run db:migrate      # drizzle-kit migrate, via postgres.js
bun run db:seed         # esvazia as tabelas e grava 20 usuários de exemplo; recusa NODE_ENV=production
bun test                # os testes do pacote
```

O drizzle-kit não conecta por Bun SQL, por isso o `postgres` (postgres.js) é dependência de desenvolvimento, só para ele. O drizzle-kit, o driver e o drizzle-seed são de desenvolvimento: entram na imagem de migração, que instala sem `--production`, e ficam fora da instalação de produção dos apps. O `@electric-sql/pglite` é peer opcional, presente onde os testes rodam.

## Deploy

```bash
docker build -f packages/infra/database/Dockerfile .
```

No compose, o serviço `migrate` roda antes da api, e ela só sobe com `service_completed_successfully`. Num orquestrador, o equivalente é uma tarefa avulsa antes do rollout.
