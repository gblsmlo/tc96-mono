# 0015. Workspace é o `team` do Better Auth, e o admin da plataforma vem do plugin `admin`

- **Status:** Proposed
- **Date:** 2026-12-16
- **Origin:** as quatro perguntas da wave W7 ([spec](../../waves/foundation/W7-workspaces-and-admin.md)), respondidas pelo dono em 2026-12-16.
- **Supersedes:** nada. Estende a [0014](0014-members-invitations-outside-rls.md) às tabelas novas do plugin de organizações.

## Context

Fatos lidos em 2026-12-16, sobre a branch da W6 @ `5b67b22`, com `better-auth` 1.7.14:

- **O plugin `organization` tem teams desligados.** Ligados (`teams.enabled`), ele declara as tabelas `team` e `teamMember`, a coluna `activeTeamId` na sessão e `teamId` no convite (os ids juntados por vírgula, por isso texto). Criar uma organização cria um team com o nome dela e põe quem a criou nele (`defaultTeam`, ligado por padrão).
- **As rotas de team checam a organização.** `create-team`, `update-team` e `remove-team` pedem `team:create`, `team:update` e `team:delete`; `add-team-member` e `remove-team-member` pedem `member:update` e `member:delete`, e só aceitam quem é membro da organização. O team é sempre buscado junto com a organização (`findTeamById({ teamId, organizationId })`). `list-team-members` só responde a quem está no team.
- **O plugin `admin` tem uma access control própria**, separada da do plugin de organizações. Ela lê o papel da coluna `users.role` (`user` por padrão), não o de `members.role`. Os statements padrão são `user` (inclusive `impersonate`, `impersonate-admins` e `set-role`) e `session`. O papel padrão `admin` concede `impersonate` e `set-role`.
- **O plugin `admin` não tem uma opção que desligue a personificação.** Ela é uma permissão (`user:impersonate`); `adminUserIds` passa por cima de toda permissão, personificar incluído.
- **A coluna `role` do usuário é `input: false`.** O cadastro e o `update-user` do Better Auth não a aceitam.

## Decision

1. **Workspace é o `team` do Better Auth.** O código e as tabelas usam os nomes dele (`team`, `teams`, `team_members`); só a interface diz "workspace". O `defaultTeam` fica ligado, como no Better Auth. Quem cria um workspace entra nele (`organizationHooks.afterCreateTeam` em `createAuth`), porque o Better Auth só lista os membros de um team a quem está nele.
2. **O dado de tenant continua da organização.** A RLS segue por `organization_id`, como a W5 a deixou. `teams` e `team_members` ficam fora da RLS, pelo mesmo motivo de `members` e `invitations` na 0014: o Better Auth as lê pelo adapter dele, fora de `withOrganization` (a lista de teams de um usuário atravessa organizações). O isolamento delas é o do plugin, que busca todo team junto com a organização e checa que quem pede é membro dela; os testes de `@tc96/auth-config` provam isso com duas organizações. Nenhum store do template toca essas tabelas.
3. **O admin da plataforma é o papel `admin` do plugin `admin`**, numa access control própria em `@tc96/auth-schemas/access` (`PLATFORM_STATEMENTS`, `PLATFORM_ROLES`, `PLATFORM_ROLE_GRANTS`), separada da da organização. Ele concede `user:list`, `user:get`, `user:ban`, `session:list` e `session:revoke`, e nada mais.
4. **Ninguém personifica nem troca o papel da plataforma pela api.** Nenhum papel concede `impersonate`, `impersonate-admins` nem `set-role`, e `adminUserIds` não é usado. O primeiro admin da plataforma é dado por quem opera o banco (`update users set role = 'admin'`), fora de qualquer rota.
5. **O papel `admin` da organização não muda** e não dá nada na plataforma: os dois papéis moram em colunas diferentes (`members.role` e `users.role`) e em access controls diferentes.
6. **O layout de página dos clientes passa a `PageLayout`**, `PageProvider` e `usePage`, em `@tc96/ui/layouts/page-layout`, para que "workspace" no código queira dizer só o conceito novo.

## Alternatives

- **Uma tabela `workspaces` própria do scaffold.** Perdeu: reescreveria o que o plugin já faz (permissões, membros, convite para um team) e sairia do caminho de atualização do Better Auth.
- **Um dado de tenant por workspace, com RLS por `team_id`.** Perdeu: reabre a W5 e exige fixar o workspace em toda transação; o dono quis o workspace como agrupamento.
- **O admin da plataforma como um papel a mais da organização.** Perdeu: um papel de organização só vale na organização ativa, e o admin da plataforma age sobre todas.
- **`adminUserIds` para o primeiro admin.** Perdeu: concede toda permissão do plugin, personificar incluído, e os ids são seriais, diferentes em cada ambiente.
- **Conceder `set-role` ao admin da plataforma.** Perdeu: um admin comprometido criaria outros; dar o papel fica como ato de quem opera o banco, até um projeto precisar de outra coisa.

## Consequences

- **Banco.** Uma migration nova cria `teams` e `team_members` e acrescenta `users.role`, `users.banned`, `users.ban_reason`, `users.ban_expires`, `sessions.impersonated_by`, `sessions.active_team_id` e `invitations.team_id`. As duas tabelas novas entram na allowlist `notTenantOwned`, com o motivo apontando para esta ADR.
- **Testes.** `packages/auth/config/test/` confere as duas matrizes contra o Better Auth e prova cada regra com duas organizações; uma versão nova do Better Auth que mude os statements padrão falha esses testes.
- **Custo.** O isolamento de `teams` e `team_members` depende do plugin, como o de `members` na 0014. Um store novo do template sobre elas precisa do filtro por `organizationId` e de uma prova como a de `test/stores/organization-filter.test.ts`.
- **Projetos nascidos do template.** Precisam da migration, das opções novas de `createAuth` e do renome do layout; a nota de entrega da W7, seção 6, diz o que portar.

## Open questions

- Uma tela para dar e tirar o papel de admin da plataforma, com `set-role` concedido a um papel acima do `admin`. Decide o dono quando um projeto pedir.
- A personificação para suporte, com `impersonate` concedido e auditado. Decide o dono.
