# W5: nota de entrega

Branch `claude/wave-w5-tenant-isolation-372ee2`, a partir de `origin/main` @ `e774218` (construída sobre `33259a0`, rebaseada depois do #173, #174 e #175; os testes do pacote rodaram de novo sobre a base nova: 108 pass, 0 fail). Cobre os itens 1 a 3 da #52; o item 4 (nome das roles) fica para a W10.

Rodada 2: corrige os seis achados da auditoria `docs/audits/W5-audit-1.md` (veredito FAIL sobre `c28be5d`). A resposta a cada achado está na seção 7.

## 1. Critérios

| ID | Onde está | Como foi conferido |
| --- | --- | --- |
| W5-AC1 | A guarda: `packages/infra/database/src/role-guard.ts:53` (`findRowLevelSecurityBypasses`) julga as duas roles da conexão, a autenticada (`session_user`) e a em uso (`current_user`), em `:56`; `:15` (`bypassesOf`) recusa superusuário e `BYPASSRLS` em `:19` e a dona de tabela com RLS em `:36`, contando como a própria role toda role de que ela é membro (`'MEMBER'`, com ou sem `INHERIT`). `:70` (`assertRowLevelSecurityApplies`) é chamada no boot em `apps/api/src/index.ts:16`, logo depois do `createDb`. | Um teste por caso em `packages/infra/database/test/role-guard.test.ts`: superusuário `:35`; autenticou como superusuário e usa a role de aplicação (`options=-c role=...`) `:39`; autenticou com `BYPASSRLS` e usa a role de aplicação `:46`; `BYPASSRLS` `:54`; dona `:59`; membro da dona `:64`; membro de `BYPASSRLS` `:71`; membro `NOINHERIT` da dona `:79` e de `BYPASSRLS` `:86`; a mensagem do boot `:104`. Cada regra quebrada à mão faz o teste dela falhar (seção 2, rodada 2). Em Postgres 17.10, a api para no boot com `postgres`, inclusive com `?options=-c role=tc96_api`, e diz por quê. |
| W5-AC2 | O mesmo código: a role de aplicação não é superusuário, não tem `BYPASSRLS`, não é dona de nada e autentica como ela mesma. | `packages/infra/database/test/role-guard.test.ts:93` (`tc96_app`) e `:98` (uma role de login que herda dela, como `tc96_api`). Em Postgres 17.10, a api sobe com `tc96_api` e responde `/health`. O `docker compose up`: ver Desvios e Itens abertos. |
| W5-AC3 | `docs/architecture/decisions/0014-members-invitations-outside-rls.md`, status `Proposed`. Os motivos da allowlist em `packages/infra/database/test/tenancy.test.ts:21` e `:23` e o README do pacote, seção "Tabela de tenant", apontam para ela. | Leitura. O critério pede `Accepted` pelo dono: só o dono aceita. |
| W5-AC4 | O filtro existe em `packages/infra/database/src/stores/users.ts:28`, `:53`, `:54` e `:72`. A prova: `packages/infra/database/test/stores/organization-filter.test.ts`, em duas camadas. | O SQL: `:90` roda cada método do `UsersGateway` e do `UsersTransaction` (o `satisfies` falha o typecheck quando a porta ganha um método fora do teste) e `:30` (`missingFilter`) exige, em cada comando nessas tabelas, com ou sem aspas no nome, `organization_id = $n` ligado à organização da chamada, um por leitura da tabela, e nenhum `or` (`:38`). O comportamento: `:204` a `:240` rodam cada método contra duas organizações que dividem um usuário e falham quando ele lê, conta, renomeia, apaga ou grava uma linha da outra. `:49` falha quando um store, em qualquer subpasta de `src/stores/`, passa a tocar `members` ou `invitations` sem entrar no teste. As quatro formas da auditoria e o store em subpasta falham (seção 2, rodada 2). |
| W5-AC5 | `packages/infra/database/src/testing.ts:27` (o predicado escrito como fonte), `:31` (`policyPredicate`: o servidor o imprime, numa tabela temporária) e `:146` (a comparação com o que ele imprimiu). | `packages/infra/database/test/tenancy.test.ts:118` falha quando a comparação volta ao texto fixo: ela exige que o verificador peça ao servidor a forma impressa. `:196` aceita o predicado escrito com outra caixa, espaços, parênteses e `::int4`; `:200` e `:206` recusam outro setting e um `WITH CHECK` diferente. Passa no PGlite (Postgres 18.6) e no Postgres 17.10. |

## 2. Comandos rodados

### Rodada 2

Sobre `origin/main` @ `e774218`.

```
$ bun install --frozen-lockfile
Checked 536 installs across 795 packages (no changes)
```

```
$ bun run check
$ bun run format:check && bun run lint && bun run typecheck && bun run test && bun run test:tooling
$ bun fmt --check
All 954 files are formatted.
$ oxlint && knip
[...]
exit=0

real	1m58.741s
```

O `oxlint` deu os mesmos avisos da rodada 1, todos em arquivos que esta wave não toca, e nenhum erro; o `knip` não apontou nada. Os testes do `check`, por workspace:

| Workspace | Arquivos | Testes | Pass | Fail | Skip | Tempo |
| --- | --- | --- | --- | --- | --- | --- |
| `@tc96/vocabulary` | 3 | 4 | 4 | 0 | 0 | 23.00ms |
| `@tc96/storage` | 1 | 8 | 8 | 0 | 0 | 21.00ms |
| `@tc96/resend` | 1 | 11 | 11 | 0 | 0 | 27.00ms |
| `@tc96/ui` | 2 | 9 | 9 | 0 | 0 | 70.00ms |
| `@tc96/env` | 1 | 3 | 3 | 0 | 0 | 104.00ms |
| `@tc96/helpers` | 9 | 29 | 29 | 0 | 0 | 109.00ms |
| `@tc96/jobs` | 1 | 9 | 9 | 0 | 0 | 127.00ms |
| `@tc96/activity` | 3 | 13 | 13 | 0 | 0 | 127.00ms |
| `@tc96/tasks` | 3 | 11 | 11 | 0 | 0 | 143.00ms |
| `@tc96/users` | 4 | 23 | 23 | 0 | 0 | 148.00ms |
| `@tc96/observability` | 1 | 25 | 25 | 0 | 0 | 157.00ms |
| `@tc96/auth-schemas` | 7 | 68 | 68 | 0 | 0 | 313.00ms |
| `@tc96/auth-actions` | 17 | 112 | 112 | 0 | 0 | 117.00ms |
| `@tc96/auth-hooks` | 9 | 50 | 50 | 0 | 0 | 682.00ms |
| `@tc96/ai` | 6 | 167 | 167 | 0 | 0 | 3.00s |
| `@tc96/database` | 12 | 119 | 119 | 0 | 0 | 37.19s |
| `@tc96/playwright` | 6 | 100 | 100 | 0 | 0 | 118.00ms |
| `@tc96/auth-config` | 7 | 46 | 46 | 0 | 0 | 17.05s |
| `@tc96/auth-api` | 4 | 29 | 29 | 0 | 0 | 6.57s |
| `@tc96/api` | 12 | 131 | 131 | 0 | 0 | 29.62s |
| `@tc96/web` | 11 | 109 | 109 | 0 | 0 | 1.94s |
| `@tc96/admin` | 19 | 114 | 114 | 0 | 0 | 6.40s |
| `@tc96/env-leak-check` | 1 | 2 | 2 | 0 | 0 | 16.00ms |
| `@tc96/dev-proxy` | 2 | 8 | 8 | 0 | 0 | 64.00ms |
| `@tc96/agent-docs` | 1 | 8 | 8 | 0 | 0 | 68.00ms |
| `@tc96/package-checks` | 4 | 38 | 38 | 0 | 0 | 77.00ms |
| `@tc96/affected-tests` | 2 | 13 | 13 | 0 | 0 | 128.00ms |
| `@tc96/template` | 2 | 46 | 46 | 0 | 0 | 365.00ms |
| `@tc96/lint-rules` | 1 | 3 | 3 | 0 | 0 | 620.00ms |
| `@tc96/test-kit` | 2 | 7 | 7 | 0 | 0 | 4.17s |
| **total** | 154 | 1315 | 1315 | 0 | 0 | |

Os testes novos, cada arquivo sozinho, em `packages/infra/database`:

```
$ bun test ./test/role-guard.test.ts
 12 pass
 0 fail
$ bun test ./test/stores/organization-filter.test.ts
 9 pass
 0 fail
$ bun test ./test/tenancy.test.ts
 24 pass
 0 fail
```

#### Achado 1 reproduzido em Postgres 17.10, antes da correção

`postgres:17-alpine` na porta 55432, com `docker/init-roles.sql` e as migrations aplicadas como `postgres`. A guarda de `c28be5d` sobre `postgres://postgres:...@127.0.0.1:55432/tc96?options=-c%20role%3Dtc96_api`, e na mesma URL `reset role` e `set role postgres` numa transação:

```
guard → []
start [
  {
    session_user: "postgres",
    current_user: "tc96_api",
  }, count: 1, command: "SELECT", lastInsertRowid: null, affectedRows: 0
]
after reset role [
  {
    current_user: "tc96_api",
  }, count: 1, command: "SELECT", lastInsertRowid: null, affectedRows: 0
]
after set role postgres [
  {
    current_user: "postgres",
    rolsuper: true,
  }, count: 1, command: "SELECT", lastInsertRowid: null, affectedRows: 0
]
```

#### O mesmo, depois da correção

```
postgres + options=-c role=tc96_api → [ "postgres, the role the connection authenticated as, is a superuser" ]
tc96_api → []
postgres → [ "postgres is a superuser" ]
```

A api por `bun src/index.ts`, com a URL que entra como `postgres` e usa `tc96_api`:

```
$ DATABASE_URL='postgres://postgres:...@127.0.0.1:55432/tc96?options=-c%20role%3Dtc96_api' bun src/index.ts
error: Refusing to start: row level security does not apply to the database role (postgres, the role the connection authenticated as, is a superuser). Connect as a login role that inherits the application role and owns no table, as the Roles section of packages/infra/database/README.md describes.
exit=1
```

#### Cada regra quebrada à mão faz o teste dela falhar

Cada bloco mostra a quebra, o teste rodado com `bun test <arquivo> -t <nome>` e a restauração. Nada disso foi commitado. As formas B1, B2, B4 e B5 são as do passo 2 da auditoria; o store em subpasta é o arquivo novo que ela descreve.

##### Blocker: judge only current_user

```
--- break: src/role-guard.ts
    56c56,57
    <   const { session_user: session, current_user: current } = identity
    ---
    >   const { current_user: current } = identity
    >   const session = current
- Expected  - 3
+ Received  + 1
(fail) the role the api connects as > refuses a connection that authenticated as a superuser and acts as the application role [19.59ms]
- Expected  - 3
+ Received  + 1
(fail) the role the api connects as > refuses a connection that authenticated with BYPASSRLS and acts as the application role [4.89ms]
 0 pass
 2 fail
--- restored: identical
```

##### Minor 3: USAGE instead of MEMBER, roles query

```
--- break: src/role-guard.ts
    19c19
    <       from pg_roles where pg_has_role(${subject}, oid, 'MEMBER') order by rolname`,
    ---
    >       from pg_roles where pg_has_role(${subject}, oid, 'USAGE') order by rolname`,
- Expected  - 3
+ Received  + 1
(fail) the role the api connects as > refuses a NOINHERIT member of a role with BYPASSRLS [5.36ms]
 1 pass
 1 fail
--- restored: identical
```

##### Minor 3: USAGE instead of MEMBER, owner query

```
--- break: src/role-guard.ts
    36c36
    <         and pg_has_role(${subject}, relowner, 'MEMBER')
    ---
    >         and pg_has_role(${subject}, relowner, 'USAGE')
- Expected  - 3
+ Received  + 1
(fail) the role the api connects as > refuses a NOINHERIT member of the owner of a tenant table [28.05ms]
 1 pass
 1 fail
--- restored: identical
```

##### Major B1: deleteMembership with OR

```
--- break: src/stores/users.ts
    -import { and, asc, eq, exists, inArray, sql } from 'drizzle-orm'
    +import { and, asc, eq, exists, inArray, or, sql } from 'drizzle-orm'
    -    await tx.delete(members).where(and(eq(members.userId, userId), eq(members.organizationId, organizationId)))
    +    await tx.delete(members).where(or(eq(members.userId, userId), eq(members.organizationId, organizationId)))
- []
+ [
+   "members: an or can widen the organization filter",
+ ]
- Expected  - 1
+ Received  + 3
(fail) the SQL the users store sends on members and invitations > binds the organization of the call in every statement, for every method of the port [27.01ms]
- [
-   "3:owner",
- ]
+ []
- Expected  - 3
+ Received  + 1
(fail) each method of the users store, against two organizations that share a user > deleteMembership removes only the membership in the organization [4.69ms]
- [
-   "1:owner",
-   "2:member",
- ]
+ []
- Expected  - 4
+ Received  + 1
(fail) each method of the users store, against two organizations that share a user > insertMembership writes the membership in the organization of the call [6.28ms]
 6 pass
 3 fail
--- restored: identical
```

##### Major B2: isMemberOf with OR

```
--- break: src/stores/users.ts
    -import { and, asc, eq, exists, inArray, sql } from 'drizzle-orm'
    +import { and, asc, eq, exists, inArray, or, sql } from 'drizzle-orm'
    -      .where(and(eq(members.userId, users.id), eq(members.organizationId, organizationId))),
    +      .where(or(eq(members.userId, users.id), eq(members.organizationId, organizationId))),
- []
+ [
+   "members: an or can widen the organization filter",
+   "members: an or can widen the organization filter",
+   "members: an or can widen the organization filter",
+   "members: an or can widen the organization filter",
+ ]
- Expected  - 1
+ Received  + 6
(fail) the SQL the users store sends on members and invitations > binds the organization of the call in every statement, for every method of the port [28.36ms]
+   2,
- Expected  - 0
+ Received  + 1
(fail) each method of the users store, against two organizations that share a user > listMembers lists only the members of the organization, and counts only them [3.54ms]
(fail) each method of the users store, against two organizations that share a user > findMember does not find a member of another organization [2.79ms]
(fail) each method of the users store, against two organizations that share a user > renameMember does not rename a member of another organization [6.52ms]
 5 pass
 4 fail
--- restored: identical
```

##### Major B4: deleteMembership as raw SQL

```
--- break: src/stores/users.ts
    -    await tx.delete(members).where(and(eq(members.userId, userId), eq(members.organizationId, organizationId)))
    +    await tx.execute(sql`delete from members where user_id = ${userId}`)
- []
+ [
+   "members: no members.organization_id = $n filter",
+ ]
- Expected  - 1
+ Received  + 3
(fail) the SQL the users store sends on members and invitations > binds the organization of the call in every statement, for every method of the port [26.81ms]
- [
-   "1:owner",
-   "2:member",
- ]
+ []
- Expected  - 4
+ Received  + 1
(fail) each method of the users store, against two organizations that share a user > deleteMembership removes only the membership in the organization [4.66ms]
- [
-   "1:owner",
-   "2:member",
- ]
+ []
- Expected  - 4
+ Received  + 1
(fail) each method of the users store, against two organizations that share a user > insertMembership writes the membership in the organization of the call [3.59ms]
 6 pass
 3 fail
--- restored: identical
```

##### Major B5: filter OR true

```
--- break: src/stores/users.ts
    -    await tx.delete(members).where(and(eq(members.userId, userId), eq(members.organizationId, organizationId)))
    +    await tx.delete(members).where(and(eq(members.userId, userId), sql`(${eq(members.organizationId, organizationId)} or true)`))
- []
+ [
+   "members: an or can widen the organization filter",
+ ]
- Expected  - 1
+ Received  + 3
(fail) the SQL the users store sends on members and invitations > binds the organization of the call in every statement, for every method of the port [22.61ms]
- [
-   "1:owner",
-   "2:member",
- ]
+ []
- Expected  - 4
+ Received  + 1
(fail) each method of the users store, against two organizations that share a user > deleteMembership removes only the membership in the organization [4.53ms]
- [
-   "1:owner",
-   "2:member",
- ]
+ []
- Expected  - 4
+ Received  + 1
(fail) each method of the users store, against two organizations that share a user > insertMembership writes the membership in the organization of the call [3.91ms]
 6 pass
 3 fail
--- restored: identical
```

##### Major: a store in a subfolder of src/stores

```
--- break: new file src/stores/extra/leak.ts
    import { sql } from 'drizzle-orm'
    import type { Database } from '../../clients/postgres'
    import { members } from '../../schemas'
    
    export const leak = (db: Database, userId: number) => db.delete(members).where(sql`user_id = ${userId}`)
(fail) stores that touch members and invitations > are all run by this test, in any folder under src/stores [0.89ms]
 0 pass
 1 fail
--- restored: activity.ts index.ts jobs.ts tasks.ts users.ts
```

##### Minor 4: back to the fixed text

```
--- break: src/testing.ts
    -  const predicate = await policyPredicate(db)
    +  const predicate = `(organization_id = (NULLIF(current_setting('${ORGANIZATION_SETTING}'::text, true), ''::text))::integer)`
(fail) the tenant isolation pattern over the schema > compares each policy with the predicate as this server prints it, not with a fixed text [19.84ms]
 23 pass
 1 fail
--- restored: identical
```


### Autoconferência (rodada 1, `c28be5d`)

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

### Testes do pacote, enquanto trabalhava (rodada 1)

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

### Cada regra quebrada à mão faz o teste dela falhar (rodada 1; os números de linha são os de `c28be5d`)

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

### Postgres 17 de verdade (a imagem do compose), num container à parte (rodada 1)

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

- **`docker compose up` não rodou nesta sessão.** A pilha do compose estava com outras sessões nas portas 5432, 3001 e 4000. A mesma prova rodou com a imagem do compose (`postgres:17-alpine`), o `init-roles.sql` dele e as migrations, num container à parte, com a api por `bun src/index.ts`: `postgres` para no boot, `tc96_api` sobe. A auditoria rodou a pilha: a guarda age no boot do container, e a api cai depois por um erro que existe também em `main` (Itens abertos).
- **W5-AC3 fica `Proposed`.** A spec pede `Accepted` pelo dono; o implementador não aceita uma ADR.
- **W5-AC4 cobre os stores do template.** "Toda consulta" vale para o código do template: as consultas do Better Auth a essas tabelas são dele, e a do `activateOrganization` (`packages/auth/config/src/active-organization.ts`) lê por `userId` do próprio usuário, de propósito. A ADR 0014 escreve as duas exceções.
- **A guarda também recusa a role autenticada e os membros de uma role proibida.** A spec pede os três casos da role da conexão. A guarda julga também a role com que a conexão autenticou, porque `RESET ROLE` volta a ela, e conta como a própria role toda role de que ela é membro, porque um membro faz `SET ROLE`. Um membro com `INHERIT FALSE, SET FALSE` também é recusado: a mensagem diz "is a member of", não "can SET ROLE to".
- **A branch não se chama `wave/w5-<slug>`.** É a do worktree desta sessão.

## 5. Itens abertos

- O `docker compose up` da api cai logo depois do boot com `Cannot find module '/srv/tc96/node_modules/thread-stream/lib/worker.js'`, em `main` também (auditoria, Observação 1). Fora do escopo da W5.
- O PGlite sempre autentica como `postgres`: os testes da guarda trocam o `session_user` com `SET SESSION AUTHORIZATION`. A conexão que autentica como outra role de verdade foi conferida à mão em Postgres 17.10, não por teste. Registrado em `test-cases/authorization/tenant-isolation.md`, Lacunas.
- O verificador da policy não olha para quem ela vale: uma policy `TO pg_monitor` com o predicado certo passa, e a tabela fica fechada para a api (falha fechado). Anterior à W5 (auditoria, Observação 4).
- `invitations` não tem store: o teste de filtro não roda nenhum comando nela (auditoria, Observação 5).
- O teste de filtro não vê uma consulta a `members` ou `invitations` escrita fora de `src/stores/` (um script, um job).
- O item 4 da #52 (renomear `tc96_app` e `tc96_api` num lugar só) continua aberto, para a W10.

## 6. O que um projeto perde

Um projeto nascido antes desta wave:

- sobe a api com qualquer role, inclusive `postgres`, e a RLS some em silêncio. Para portar: `src/role-guard.ts` e o export em `src/index.ts` de `@tc96/database`, e a linha `await assertRowLevelSecurityApplies(db)` depois do `createDb` em `apps/api/src/index.ts`;
- tem o teste do predicado preso ao texto que o Postgres 17/18 imprime. Para portar: `policyPredicate` e a comparação em `src/testing.ts`;
- não tem prova de que as consultas a `members` e `invitations` filtram por organização. Para portar: `test/stores/organization-filter.test.ts`, ajustado aos stores do projeto;
- não tem a ADR 0014 nem `test-cases/authorization/tenant-isolation.md`.

## 7. Resposta do implementador

Respostas à auditoria `docs/audits/W5-audit-1.md`, um item por achado. Concordo com os seis; nenhum foi pulado.

1. **Blocker, a guarda só lia `current_user`.** Corrigido. O passo 1 do auditor foi reproduzido antes da correção (seção 2, rodada 2). A guarda julga agora as duas roles da conexão (`packages/infra/database/src/role-guard.ts:53`). No Postgres 17.10, um `session_authorization` passado em `options` é ignorado (o `session_user` fica `postgres`), então `session_user` é a role autenticada no boot. Os testes `test/role-guard.test.ts:39` e `:46` falham quando a guarda volta a olhar só `current_user`.
2. **Major, o teste de filtro procurava texto.** Corrigido em duas camadas (`test/stores/organization-filter.test.ts`). A checagem do SQL passou a aceitar o nome da tabela sem aspas e a recusar qualquer `or` num comando nessas tabelas. A busca por stores passou a descer em subpastas (`**/*.ts`). E uma prova nova, de comportamento, roda cada método contra duas organizações que dividem um usuário. Cada uma das quatro formas da auditoria e o store em subpasta fazem o teste falhar (seção 2, rodada 2). A recusa a qualquer `or` é mais estrita que o necessário: um `or` entre duas condições que já filtram pela organização seria seguro. Se um store precisar disso, a regra é revista junto com ele.
3. **Minor, `USAGE` em vez de `MEMBER` passava.** Corrigido com dois casos `NOINHERIT` (`test/role-guard.test.ts:79` e `:86`): trocar `'MEMBER'` por `'USAGE'` em qualquer uma das duas consultas faz um deles falhar.
4. **Minor, voltar ao texto fixo passava.** Corrigido em `test/tenancy.test.ts:118`: o teste exige que o verificador peça ao servidor a forma impressa do predicado, e falha com o texto fixo. Limite: a prova é do mecanismo. Nenhum Postgres disponível aqui imprime o predicado de outro jeito, então nenhum teste mostra o texto fixo errando numa versão real.
5. **Minor, `export { ... }` no barrel.** Corrigido: `packages/infra/database/src/index.ts:3` usa `export * from './role-guard'`. As duas linhas anteriores do arquivo, que já quebravam a regra antes da W5, ficaram como estavam, fora do escopo.
6. **Minor, ID de regra no comentário.** Corrigido: `apps/api/src/index.ts:17` não cita mais o ID.

Observações da auditoria: a 2 (a guarda roda uma vez) está escrita no README do pacote e no JSDoc de `assertRowLevelSecurityApplies`. A 3 (a mensagem para `SET FALSE`) foi corrigida: a mensagem diz "is a member of". A 6 (provas mais estreitas que o cenário) foi corrigida em `test-cases/authorization/tenant-isolation.md`. A 7 (a contagem de testes) é refeita na rodada 2. A 1, a 4 e a 5 estão em Itens abertos.
