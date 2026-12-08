# Users · As telas de users do admin

Origin: `.specs/features/AUTHZ-01-access/spec.md` (AC-6, AC-7). A lista, a tela de um membro e o salvar do nome não têm critério escrito próprio: os cenários marcados `proposed` vêm do código e da estrutura de `docs/ARCHITECTURE.md` § 7.4. O 403 e o não encontrado já têm cenários próprios: AUTHZ-DENY-01 a 04 e 08 a 11 em [admin-permissions.md](../authorization/admin-permissions.md), e NAV-ERROR-09 (um usuário que não é membro) em [route-errors.md](../navigation/route-errors.md).

| ID | Scenario | Origin | Type | Level | Priority | Tags | Proof |
| --- | --- | --- | --- | --- | --- | --- | --- |
| USERS-ADMIN-01 | A lista mostra os membros da organização ativa sob o título | proposed | automated | integration | high | regression | `apps/admin/test/pages.test.tsx::UsersPage > lists the members under the title` |
| USERS-ADMIN-02 | A tela de um membro mostra o formulário de edição sob o título | proposed | automated | integration | normal | regression | `apps/admin/test/pages.test.tsx::UserSinglePage > shows the edit form under its title` |
| USERS-ADMIN-03 | O e-mail aparece como texto, nunca como campo: só a própria pessoa o troca | AUTHZ-01 AC-6 | automated | integration | high | security | `apps/admin/test/user-edit-form.test.tsx::UserEditForm > shows the email read-only and offers no email field, while the name stays editable` |
| USERS-ADMIN-04 | Salvar manda só o nome ao api e devolve o usuário atualizado | AUTHZ-01 AC-6 | automated | integration | high | regression | `apps/admin/test/users.test.ts::updateUser > sends the name only, and returns the updated user on success` |
| USERS-ADMIN-05 | Um nome salvo invalida as leituras de users | proposed | automated | unit | high | regression | `apps/admin/test/users-lib.test.ts::usersMutations > a saved name invalidates every users read` |
| USERS-ADMIN-06 | Uma recusa ao salvar (403, usuário que não é mais membro) não invalida nada | AUTHZ-01 AC-7 | automated | unit | normal | regression | `apps/admin/test/users-lib.test.ts::usersMutations > a refusal (%s) invalidates nothing` |
| USERS-ADMIN-07 | Depois de salvar um nome, a lista para a qual a pessoa volta mostra o nome novo | proposed | automated | e2e | high | regression | `apps/playwright/src/users/rename-user.e2e.ts::saving a new name shows the notice, and the list the visitor goes back to shows it` |
| USERS-ADMIN-08 | O link de um membro na lista abre a tela dele, com o nome que o api guardou | proposed | automated | e2e | normal | regression | `apps/playwright/src/users/open-user.e2e.ts::a member's link opens the edit screen, with the name the api stored` |
| USERS-ADMIN-09 | Em `/users`, uma conta sem organização vê a página "Sem permissão" com o motivo, entregue pelo loader através do cache | AUTHZ-01 AC-7 | automated | e2e | high | security | `apps/playwright/src/users/no-organization.e2e.ts::an account with no organization sees "Sem permissão" on /users, with the reason` |
| USERS-ADMIN-10 | Depois que a conta ganha uma organização, "Verificar de novo" troca o 403 guardado no cache pela lista | AUTHZ-01 AC-7 | automated | e2e | high | regression | `apps/playwright/src/users/no-organization.e2e.ts::"Verificar de novo" shows the members once the account has an organization` |

## Lacunas

- USERS-ADMIN-01, 02, 05, 07 e 08: sem critério escrito; a origem é o código. Decide: dono do repositório, ao escrever a spec de users.
- USERS-ADMIN-07: o título junta duas regras (o aviso e a lista), e o spec prova as duas. Decide: dono do repositório.
