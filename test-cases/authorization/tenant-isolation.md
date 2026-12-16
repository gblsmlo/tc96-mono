# Authorization · Isolamento por tenant no banco

A RLS separa as organizações nas tabelas de tenant, e só vale para uma role que não seja superusuário, não tenha `BYPASSRLS` nem seja dona da tabela. `members` e `invitations` ficam fora dela e são separadas pelo filtro dos stores ([ADR 0014](../../docs/architecture/decisions/0014-members-invitations-outside-rls.md)).

| ID | Scenario | Type | Level | Priority | Tags | Proof |
| --- | --- | --- | --- | --- | --- | --- |
| AUTHZ-TENANT-01 | A api não sobe conectada como superusuário | automated | integration | critical | security | `packages/infra/database/test/role-guard.test.ts::the role the api connects as > refuses a superuser` |
| AUTHZ-TENANT-02 | A api não sobe conectada a uma role com `BYPASSRLS`, nem a uma que pode virar uma por `SET ROLE` | automated | integration | critical | security | `packages/infra/database/test/role-guard.test.ts::the role the api connects as > refuses a role with BYPASSRLS` |
| AUTHZ-TENANT-03 | A api não sobe conectada à dona de uma tabela de tenant, nem a uma que pode virar a dona por `SET ROLE` | automated | integration | critical | security | `packages/infra/database/test/role-guard.test.ts::the role the api connects as > refuses the owner of a tenant table` |
| AUTHZ-TENANT-04 | A api sobe com a role de aplicação e com uma role de login que herda dela | automated | integration | critical | smoke, security | `packages/infra/database/test/role-guard.test.ts::the role the api connects as > accepts a login role that inherits the application role, as tc96_api does` |
| AUTHZ-TENANT-05 | Todo comando dos stores em `members` e `invitations` filtra pela organização da chamada | automated | integration | critical | security | `packages/infra/database/test/stores/organization-filter.test.ts::statements on members and invitations, the tables outside row level security > every statement the users store sends on them binds the organization of the call` |
| AUTHZ-TENANT-06 | A política de uma tabela de tenant é conferida pelo que o servidor imprime, não por um texto fixo | automated | integration | high | security | `packages/infra/database/test/tenancy.test.ts::the isolation check on tables that break the pattern > accepts the tenant predicate written with other case, spacing, parentheses and casts` |

## Lacunas

- AUTHZ-TENANT-01 a 04 provam a guarda sobre PGlite, cuja sessão é sempre o superusuário `postgres` e troca de role por `SET ROLE`. A guarda lê `current_user`; uma conexão cujo `session_user` é superusuário e entra com outra role (`options=-c role=...` no `DATABASE_URL`) passa nela e pode voltar com `RESET ROLE`. Decide: dono do repositório.
