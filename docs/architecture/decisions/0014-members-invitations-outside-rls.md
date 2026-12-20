# 0014. `members` e `invitations` ficam fora do RLS, filtrados no código

- **Status:** Proposed
- **Date:** 2026-12-16
- **Origin:** item 2 da issue #52, na wave W5 (isolamento por tenant endurecido).
- **Supersedes:** nada. Escreve a decisão que hoje mora só no motivo da allowlist `notTenantOwned` de `packages/infra/database/test/tenancy.test.ts`.

## Context

Fatos lidos em 2026-12-16, em `main` @ `33259a0`:

- **As tabelas de tenant têm RLS.** `tenantTable` (`packages/infra/database/src/schemas/tenancy.ts`) põe a política `<tabela>_tenant_isolation`, que compara `organization_id` com o `app.organization_id` da transação. Só `withOrganization` fixa esse valor.
- **`members` e `invitations` têm `organization_id`, mas estão na allowlist.** Os motivos escritos: "Better Auth lists the organizations of a user across tenants" e "Better Auth reads an invitation before the invitee is a member".
- **O Better Auth lê essas tabelas sem organização ativa.** No login, `activateOrganization` (`packages/auth/config/src/active-organization.ts`) lê as memberships do usuário por `userId`, em todas as organizações, para escolher a ativa. O plugin de organizações lista as organizações do usuário, e aceitar um convite lê o convite pelo id antes de o convidado ser membro. Nenhuma dessas leituras passa por `withOrganization`: o Better Auth abre as próprias consultas pelo adapter.
- **O código do template que toca `members` é um store só.** `packages/infra/database/src/stores/auth.ts` (`createMembershipStore`) filtra cada consulta por `organizationId` (o `memberOf`, o `lockMemberships`, o `deleteMembership`); o store de users o recebe do `app.ts`. Nenhum store toca `invitations`.
- **Com RLS, uma consulta fora de `withOrganization` não vê nada.** É o que faz o isolamento falhar fechado nas tabelas de tenant (`test/tenancy.test.ts`, "outside withOrganization nothing is visible").

## Decision

`members` e `invitations` **continuam fora do RLS**. O isolamento delas é o filtro por `organizationId` escrito no código, e esse filtro tem prova:

- **Nos stores do template**, toda consulta a `members` ou `invitations` compara `"<tabela>"."organization_id"` com a organização da chamada. `packages/infra/database/test/stores/organization-filter.test.ts` prova isso de dois jeitos: captura o SQL de cada método e falha quando um comando nessas tabelas perde o filtro, o liga a outro valor ou o alarga com um `or`; e roda cada método contra duas organizações que dividem um usuário, falhando quando ele lê ou muda uma linha da outra. O mesmo teste falha quando um store novo passa a tocar essas tabelas sem entrar na lista que ele roda.
- **No Better Auth**, as consultas são dele. Elas são escopadas pelo usuário da sessão ou pelo convite, e a autorização do plugin decide quem lê o quê. O template não as reescreve.
- **A única leitura do template sem organização** é a de `activateOrganization`, por `userId` do próprio usuário que está entrando, e ela existe justamente para escolher a organização.
- O motivo de cada uma na allowlist e o README de `@tc96/database` apontam para esta ADR.

## Alternatives

- **RLS com uma política por usuário** (`user_id = app.user_id` ou `organization_id = app.organization_id`). Perdeu: exigiria fixar `app.user_id` em toda consulta do Better Auth, e o adapter dele não abre transação nossa nem aceita um gancho por consulta. Sem o valor, o login não acharia nenhuma membership e falharia fechado para todo mundo.
- **RLS com uma conexão à parte para o Better Auth, com `BYPASSRLS`.** Perdeu: são dois `DATABASE_URL`, e a guarda de boot desta mesma wave recusa uma conexão com `BYPASSRLS`. O ganho seria só no código do template, que o teste de filtro já cobre.
- **RLS com uma política permissiva para a role da aplicação.** Perdeu: uma política `USING (true)` para `tc96_app` é o mesmo que não ter RLS, com a aparência de ter.

## Consequences

- **Testes.** Um método novo no `UsersGateway` falha o typecheck do teste de filtro até entrar nele. Um store novo que toca `members` ou `invitations` falha o teste até entrar na lista.
- **Custo.** O filtro depende de quem escreve o store; a RLS seria a segunda linha e aqui não existe. Uma consulta escrita fora de `src/stores/` (um script, um job) não é vista pelo teste.
- **Better Auth.** Uma versão nova do plugin de organizações que mude como lê essas tabelas não é vista por este teste: os testes de `@tc96/auth-config` e de `apps/api` seguem sendo a prova do comportamento dele.
- **Projetos nascidos do template.** Nada a portar além do teste de filtro, que um projeto copia se já tiver o próprio store sobre essas tabelas.

## Open questions

- Se o Better Auth passar a aceitar um gancho por consulta (ou o template passar a ler `members` só pelos stores), a política por usuário volta a ser possível. Decide o dono.
