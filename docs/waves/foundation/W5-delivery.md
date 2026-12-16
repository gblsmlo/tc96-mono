# W5: nota de entrega

Branch `claude/wave-w5-tenant-isolation-372ee2`, a partir de `origin/main` @ `e774218` (construída sobre `33259a0`, rebaseada depois do #173, #174 e #175; os testes do pacote rodaram de novo sobre a base nova: 108 pass, 0 fail). Cobre os itens 1 a 3 da #52; o item 4 (nome das roles) fica para a W10.

## 1. Critérios

| ID | Onde está | Como foi conferido |
| --- | --- | --- |
| W5-AC1 | A guarda: `packages/infra/database/src/role-guard.ts:19` (`findRowLevelSecurityBypasses`: superusuário e `BYPASSRLS` em `:22`, dona de tabela com RLS em `:41`, também por `SET ROLE`) e `:58` (`assertRowLevelSecurityApplies`). Chamada no boot em `apps/api/src/index.ts:16`, logo depois do `createDb`. | Um teste por caso em `packages/infra/database/test/role-guard.test.ts`: superusuário `:28`, `BYPASSRLS` `:32`, dona `:37`, quem vira a dona por `SET ROLE` `:42`, quem vira `BYPASSRLS` por `SET ROLE` `:49`, a mensagem do boot `:67`. Cada regra quebrada à mão faz o teste dela falhar (seção 2). Em Postgres 17 real, a api para no boot com `postgres` e o motivo. |
| W5-AC2 | O mesmo código: a role de aplicação não é superusuário, não tem `BYPASSRLS` e não é dona de nada. | `role-guard.test.ts:56` (`tc96_app`) e `:61` (uma role de login que herda dela, como `tc96_api`). Em Postgres 17 real, a api sobe com `tc96_api` e responde `/health`. O `docker compose up` não rodou: ver Desvios. |
| W5-AC3 | `docs/architecture/decisions/0014-members-invitations-outside-rls.md`, status `Proposed`. Os motivos da allowlist em `packages/infra/database/test/tenancy.test.ts:20` e `:22` e o README do pacote, seção "Tabela de tenant", apontam para ela. | Leitura. O critério pede `Accepted` pelo dono: só o dono aceita. |
| W5-AC4 | O filtro já existia em `packages/infra/database/src/stores/users.ts:28`, `:53`, `:54` e `:72`. A prova nova: `packages/infra/database/test/stores/organization-filter.test.ts`. | `:113` roda cada método do `UsersGateway` e do `UsersTransaction` (o `satisfies` falha o typecheck quando a porta ganha um método fora do teste), captura o SQL e exige `"<tabela>"."organization_id" = $n` ligado à organização da chamada em cada comando nessas tabelas. `:104` falha quando outro store passa a tocar `members` ou `invitations`. `:125` prova que o verificador recusa o filtro ausente, o ligado a outra organização e o que cobre só uma das leituras. Quebras na seção 2. |
| W5-AC5 | `packages/infra/database/src/testing.ts:27` (o predicado escrito como fonte), `:31` (`policyPredicate`: o servidor o imprime, numa tabela temporária) e `:146` (a comparação com o que ele imprimiu). | `tenancy.test.ts:179` aceita o predicado escrito com outra caixa, espaços, parênteses e `::int4`; `:183` e `:189` recusam outro setting e um `WITH CHECK` diferente. Passa no PGlite (Postgres 18.6) e no Postgres 17.10 da imagem do compose (seção 2). Voltar ao texto literal falha quando a versão imprime `int4` em vez de `integer`. |

## 2. Comandos rodados

### Autoconferência

```
$ bun install --frozen-lockfile
Checked 536 installs across 795 packages (no changes) [69.00ms]
```

```
$ bun run check
$ bun run format:check && bun run lint && bun run typecheck && bun run test && bun run test:tooling
$ bun fmt --check
All 953 files are formatted.
$ oxlint && knip
[...]
$ bun run --parallel --filter '*' typecheck
[...]
exit=0

real	2m13.328s
```

O `oxlint` deu nove avisos e nenhum erro, todos em arquivos que esta wave não toca; o `knip` não apontou nada.

Os testes do `check`, por workspace (`bun run test` e `bun run test:tooling`):

| Workspace | Arquivos | Testes | Pass | Fail | Skip | Tempo |
| --- | --- | --- | --- | --- | --- | --- |
| `@tc96/vocabulary` | 3 | 4 | 4 | 0 | 0 | 11.00ms |
| `@tc96/resend` | 1 | 11 | 11 | 0 | 0 | 33.00ms |
| `@tc96/helpers` | 9 | 29 | 29 | 0 | 0 | 58.00ms |
| `@tc96/storage` | 1 | 8 | 8 | 0 | 0 | 58.00ms |
| `@tc96/env` | 1 | 3 | 3 | 0 | 0 | 64.00ms |
| `@tc96/ui` | 2 | 9 | 9 | 0 | 0 | 45.00ms |
| `@tc96/activity` | 3 | 13 | 13 | 0 | 0 | 103.00ms |
| `@tc96/jobs` | 1 | 9 | 9 | 0 | 0 | 101.00ms |
| `@tc96/tasks` | 3 | 11 | 11 | 0 | 0 | 121.00ms |
| `@tc96/users` | 4 | 23 | 23 | 0 | 0 | 120.00ms |
| `@tc96/observability` | 1 | 25 | 25 | 0 | 0 | 132.00ms |
| `@tc96/auth-schemas` | 7 | 68 | 68 | 0 | 0 | 285.00ms |
| `@tc96/auth-actions` | 17 | 112 | 112 | 0 | 0 | 103.00ms |
| `@tc96/auth-hooks` | 9 | 50 | 50 | 0 | 0 | 493.00ms |
| `@tc96/ai` | 6 | 167 | 167 | 0 | 0 | 2.98s |
| `@tc96/database` | 12 | 108 | 108 | 0 | 0 | 39.42s |
| `@tc96/playwright` | 6 | 100 | 100 | 0 | 0 | 106.00ms |
| `@tc96/auth-config` | 7 | 46 | 46 | 0 | 0 | 17.31s |
| `@tc96/auth-api` | 4 | 29 | 29 | 0 | 0 | 6.62s |
| `@tc96/api` | 12 | 131 | 131 | 0 | 0 | 35.97s |
| `@tc96/web` | 11 | 109 | 109 | 0 | 0 | 3.32s |
| `@tc96/admin` | 19 | 114 | 114 | 0 | 0 | 10.91s |
| `@tc96/env-leak-check` | 1 | 2 | 2 | 0 | 0 | 11.00ms |
| `@tc96/agent-docs` | 1 | 8 | 8 | 0 | 0 | 69.00ms |
| `@tc96/dev-proxy` | 2 | 8 | 8 | 0 | 0 | 75.00ms |
| `@tc96/package-checks` | 4 | 38 | 38 | 0 | 0 | 124.00ms |
| `@tc96/affected-tests` | 2 | 13 | 13 | 0 | 0 | 136.00ms |
| `@tc96/template` | 2 | 44 | 44 | 0 | 0 | 402.00ms |
| `@tc96/lint-rules` | 1 | 3 | 3 | 0 | 0 | 755.00ms |
| `@tc96/test-kit` | 2 | 7 | 7 | 0 | 0 | 6.33s |
| **total** | 154 | 1302 | 1302 | 0 | 0 | |

```
$ bun run agent-docs:check
[...]
@tc96/agent-docs check: overlap12_total	0
@tc96/agent-docs check: Exited with code 0
```

`bun run test:e2e` não rodou: a wave não toca um app de navegador nem a família de auth, e a W1 usa o Postgres do compose para a suíte de navegador nesta máquina. Fica para a CI.

### Testes do pacote, enquanto trabalhava

```
$ cd packages/infra/database && bun test
 108 pass
 0 fail
Ran 108 tests across 12 files. [44.88s]
```

```
$ cd packages/infra/database && bun test ./test/role-guard.test.ts
 8 pass
 0 fail
 9 expect() calls
Ran 8 tests across 1 file. [3.50s]
```

```
$ cd packages/infra/database && bun test ./test/tenancy.test.ts
 23 pass
 0 fail
Ran 23 tests across 1 file. [7.22s]
```

```
$ cd packages/infra/database && bun test ./test/stores/organization-filter.test.ts
 3 pass
 0 fail
 6 expect() calls
Ran 3 tests across 1 file. [3.25s]
```

### Cada regra quebrada à mão faz o teste dela falhar

Cada bloco mostra a quebra (um `diff` do arquivo), o teste dela rodado sozinho com `bun test <arquivo> -t <nome>` e a restauração. Nada disso foi commitado.

#### W5-AC1 superuser

```
--- break: src/role-guard.ts
    22c22
    <     sql`select rolname as role, rolsuper as superuser, rolbypassrls as bypassrls, rolname = current_user as is_current
    ---
    >     sql`select rolname as role, false as superuser, rolbypassrls as bypassrls, rolname = current_user as is_current
- Expected  - 1
+ Received  + 4
(fail) the role the api connects as > refuses a superuser [5.07ms]
 0 pass
 1 fail
--- restored: identical
```

#### W5-AC1 BYPASSRLS

```
--- break: src/role-guard.ts
    22c22
    <     sql`select rolname as role, rolsuper as superuser, rolbypassrls as bypassrls, rolname = current_user as is_current
    ---
    >     sql`select rolname as role, rolsuper as superuser, false as bypassrls, rolname = current_user as is_current
- Expected  - 3
+ Received  + 1
(fail) the role the api connects as > refuses a role with BYPASSRLS [6.58ms]
- Expected  - 3
+ Received  + 1
(fail) the role the api connects as > refuses a role that can SET ROLE to a role with BYPASSRLS [8.05ms]
 0 pass
 2 fail
--- restored: identical
```

#### W5-AC1 owner

```
--- break: src/role-guard.ts
    41c41
    <         and pg_has_role(current_user, relowner, 'MEMBER')
    ---
    >         and false
- Expected  - 3
+ Received  + 1
(fail) the role the api connects as > refuses the owner of a tenant table [5.09ms]
- Expected  - 3
+ Received  + 1
(fail) the role the api connects as > refuses a role that can SET ROLE to the owner of a tenant table [3.52ms]
 0 pass
 2 fail
--- restored: identical
```

#### W5-AC2 application role

```
--- break: src/role-guard.ts
    41c41
    <         and pg_has_role(current_user, relowner, 'MEMBER')
    ---
    >         and not pg_has_role(current_user, relowner, 'MEMBER')
- Expected  - 1
+ Received  + 4
(fail) the role the api connects as > accepts the application role [4.49ms]
- Expected  - 1
+ Received  + 4
(fail) the role the api connects as > accepts a login role that inherits the application role, as tc96_api does [3.30ms]
 0 pass
 2 fail
--- restored: identical
```

#### W5-AC4 deleteMembership loses the filter

```
--- break: src/stores/users.ts
    72c72
    <     await tx.delete(members).where(and(eq(members.userId, userId), eq(members.organizationId, organizationId)))
    ---
    >     await tx.delete(members).where(eq(members.userId, userId))
- Expected  - 1
+ Received  + 3
(fail) statements on members and invitations, the tables outside row level security > every statement the users store sends on them binds the organization of the call [23.05ms]
 0 pass
 1 fail
--- restored: identical
```

#### W5-AC4 isMemberOf loses the filter

```
--- break: src/stores/users.ts
    28c28
    <       .where(and(eq(members.userId, users.id), eq(members.organizationId, organizationId))),
    ---
    >       .where(eq(members.userId, users.id)),
- Expected  - 1
+ Received  + 6
(fail) statements on members and invitations, the tables outside row level security > every statement the users store sends on them binds the organization of the call [24.18ms]
 0 pass
 1 fail
--- restored: identical
```

#### W5-AC5 back to the raw deparsed literal

```
--- break: src/testing.ts
    89c89
    <   const predicate = await policyPredicate(db)
    ---
    >   const predicate = `(organization_id = (NULLIF(current_setting('${ORGANIZATION_SETTING}'::text, true), ''::text))::integer)`.replace('integer', 'int4')
- Expected  - 1
+ Received  + 5
(fail) the tenant isolation pattern over the schema > every table of the schema is either tenant-owned and isolated, or allowlisted with a reason [29.66ms]
- Expected  - 1
+ Received  + 3
(fail) the isolation check on tables that break the pattern > accepts the tenant predicate written with other case, spacing, parentheses and casts [0.24ms]
 0 pass
 2 fail
--- restored: identical
```

#### W5-AC5 WITH CHECK left unchecked

```
--- break: src/testing.ts
    146c146
    <       if (policy.cmd !== 'ALL' || policy.qual !== predicate || policy.with_check !== predicate) {
    ---
    >       if (policy.cmd !== 'ALL' || policy.qual !== predicate) {
- Expected  - 3
+ Received  + 1
(fail) the isolation check on tables that break the pattern > fails a policy whose WITH CHECK is not the tenant predicate [0.37ms]
 0 pass
 1 fail
--- restored: identical
```

#### W5-AC4 a store starts touching invitations

```
--- break: src/stores/tasks.ts
    0a1,2
    > import { invitations } from '../schemas'
    > void invitations
- Expected  - 0
+ Received  + 1
(fail) statements on members and invitations, the tables outside row level security > every store that touches them is run by this test [30.89ms]
 0 pass
 1 fail
--- restored: identical
```

### Postgres 17 de verdade (a imagem do compose), num container à parte

`postgres:17-alpine` na porta 55432, com `docker/init-roles.sql` montado, migrations aplicadas como `postgres` por `bun run db:migrate`. Removido no fim (`docker rm -f w5-tenant-pg`).

Roteiro de demo, passo 1: a api com o usuário `postgres` para no boot e diz por quê.

```
$ DATABASE_URL=postgres://postgres:...@127.0.0.1:55432/tc96 bun src/index.ts
56 |  * right after `createDb`, before it serves anything.
57 |  */
58 | export async function assertRowLevelSecurityApplies(db: Database): Promise<void> {
59 |   const violations = await findRowLevelSecurityBypasses(db)
60 |   if (violations.length === 0) return
61 |   throw new Error(
                 ^
error: Refusing to start: row level security does not apply to the database role (postgres is a superuser). Connect as a login role that inherits the application role and owns no table, as the Roles section of packages/infra/database/README.md describes.
      at assertRowLevelSecurityApplies ([...]/packages/infra/database/src/role-guard.ts:61:13)

Bun v1.4.6-canary.1+81c4a3513 (Linux x64)
exit=1

# passo 2: o valor certo
$ DATABASE_URL=postgres://tc96_api:...@127.0.0.1:55432/tc96 bun src/index.ts
api on http://localhost:39101
[2026-12-16 18:12:32.133 -0300] INFO: http.request
    traceId: "3d998da8579003dbec4248648264bda0"
    spanId: "a2dd319c34bae25b"
    context: {
      "requestId": "91c063e9-6ecb-415a-9f3b-0cefae6c43e2",
      "route": "GET /health",
      "status": 200,
      "durationMs": 2
    }
$ curl -s localhost:39101/health
{"status":"ok"}
```

O verificador do padrão de isolamento (o predicado novo incluso) e a guarda, sobre o mesmo banco:

```
violations on PG17: []
predicate deparsed by PG17: [ "(organization_id = (NULLIF(current_setting('app.organization_id'::text, true), ''::text))::integer)" ]
postgres://tc96_api:…@127.0.0.1:55432/tc96 → []
postgres://w5_bypass:…@127.0.0.1:55432/tc96 → [ "w5_bypass has BYPASSRLS" ]
postgres://postgres:…@127.0.0.1:55432/tc96 → [ "postgres is a superuser" ]
```

## 3. Dependências adicionadas

Nenhuma.

## 4. Desvios

- **`docker compose up` não rodou.** Outra sessão (a W1) estava com a pilha do compose de pé, nas portas 5432, 3001 e 4000. A mesma prova rodou com a imagem do compose (`postgres:17-alpine`), o `init-roles.sql` dele e as migrations, num container à parte, com a api por `bun src/index.ts`: `postgres` para no boot, `tc96_api` sobe. Falta rodar a pilha inteira do compose.
- **W5-AC3 fica `Proposed`.** A spec pede `Accepted` pelo dono; o implementador não aceita uma ADR.
- **W5-AC4 cobre os stores do template.** "Toda consulta" vale para o código do template: as consultas do Better Auth a essas tabelas são dele, e a do `activateOrganization` (`packages/auth/config/src/active-organization.ts`) lê por `userId` do próprio usuário, de propósito. A ADR 0014 escreve as duas exceções.
- **A guarda também recusa quem pode virar uma role proibida por `SET ROLE`.** A spec pede os três casos da role da conexão; uma role membro da dona ou de uma role com `BYPASSRLS` desliga o isolamento do mesmo jeito.
- **A branch não se chama `wave/w5-<slug>`.** É a do worktree desta sessão.

## 5. Itens abertos

- A guarda lê `current_user`. Uma conexão cujo `session_user` é superusuário e entra com outra role (`options=-c role=...` no `DATABASE_URL`) passa nela e pode voltar com `RESET ROLE`. O PGlite sempre roda a sessão como `postgres`, então o caso não tem teste sem um Postgres de verdade. Registrado em `test-cases/authorization/tenant-isolation.md`, Lacunas.
- O teste de filtro não vê uma consulta a `members` ou `invitations` escrita fora de `src/stores/` (um script, um job).
- O item 4 da #52 (renomear `tc96_app` e `tc96_api` num lugar só) continua aberto, para a W10.

## 6. O que um projeto perde

Um projeto nascido antes desta wave:

- sobe a api com qualquer role, inclusive `postgres`, e a RLS some em silêncio. Para portar: `src/role-guard.ts` e o export em `src/index.ts` de `@tc96/database`, e a linha `await assertRowLevelSecurityApplies(db)` depois do `createDb` em `apps/api/src/index.ts`;
- tem o teste do predicado preso ao texto que o Postgres 17/18 imprime. Para portar: `policyPredicate` e a comparação em `src/testing.ts`;
- não tem prova de que as consultas a `members` e `invitations` filtram por organização. Para portar: `test/stores/organization-filter.test.ts`, ajustado aos stores do projeto;
- não tem a ADR 0014 nem `test-cases/authorization/tenant-isolation.md`.
