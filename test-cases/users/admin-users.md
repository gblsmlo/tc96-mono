# Users · As telas de users do admin

A lista, a tela de um membro e o salvar do nome não têm critério escrito próprio: os cenários marcados `proposed` vêm do código e da estrutura de `docs/architecture/overview.md` § 7.4. O 403 e o não encontrado já têm cenários próprios: AUTHZ-DENY-01 a 04 e 08 a 11 em [admin-permissions.md](../authorization/admin-permissions.md), e NAV-ERROR-09 (um usuário que não é membro) em [route-errors.md](../navigation/route-errors.md).

| ID | Scenario | Type | Level | Priority | Tags | Proof |
| --- | --- | --- | --- | --- | --- | --- |
| USERS-ADMIN-01 | A lista mostra os membros da organização ativa sob o título | automated | integration | high, proposed | regression | `apps/admin/test/pages.test.tsx::UsersPage > lists the members under the title` |
| USERS-ADMIN-02 | A tela de um membro mostra o formulário de edição sob o título | automated | integration | normal, proposed | regression | `apps/admin/test/pages.test.tsx::UserSinglePage > shows the edit form under its title` |
| USERS-ADMIN-03 | O e-mail aparece como texto, nunca como campo: só a própria pessoa o troca | automated | integration | high | security | `apps/admin/test/user-edit-form.test.tsx::UserEditForm > shows the email read-only and offers no email field, while the name stays editable` |
| USERS-ADMIN-04 | Salvar manda só o nome ao api e devolve o usuário atualizado | automated | integration | high | regression | `apps/admin/test/users.test.ts::updateUser > sends the name only, and returns the updated user on success` |
| USERS-ADMIN-05 | Um nome salvo invalida as leituras de users | automated | unit | high, proposed | regression | `apps/admin/test/users-lib.test.ts::usersMutations > a saved name invalidates every users read` |
| USERS-ADMIN-06 | Uma recusa ao salvar (403, usuário que não é mais membro) não invalida nada | automated | unit | normal | regression | `apps/admin/test/users-lib.test.ts::usersMutations > a refusal (%s) invalidates nothing` |
| USERS-ADMIN-07 | Depois de salvar um nome, a lista para a qual a pessoa volta mostra o nome novo | automated | e2e | high, proposed | regression | `apps/playwright/src/users/rename-user.e2e.ts::saving a new name shows the notice, and the list the visitor goes back to shows it` |
| USERS-ADMIN-08 | O link de um membro na lista abre a tela dele, com o nome que o api guardou | automated | e2e | normal, proposed | regression | `apps/playwright/src/users/open-user.e2e.ts::a member's link opens the edit screen, with the name the api stored` |
| USERS-ADMIN-11 | A server function de salvar recusa um `email` (ou outra chave a mais) com o código `unrecognized_keys`, em vez de descartá-lo, e usa a regra de nome do contrato de users | automated | unit | high | security | `apps/admin/test/server-function-inputs.test.ts::updateUserInput > refuses an email next to the name, instead of dropping it` |

## Lacunas

- USERS-ADMIN-01, 02, 05, 07 e 08: sem critério escrito; a origem é o código. Decide: dono do repositório, ao escrever a spec de users.
- USERS-ADMIN-07: o título junta duas regras (o aviso e a lista), e o spec prova as duas. Decide: dono do repositório.

## Aposentados

- USERS-ADMIN-09: "Em `/users`, uma conta sem organização vê a página "Sem permissão" com o motivo, entregue pelo loader através do cache". Aposentado em 2026-12-16: uma conta sem organização não chega mais à tela de membros; vai para o onboarding (W6), e ORG-ONBOARD-02 toma o lugar.
- USERS-ADMIN-10: "Depois que a conta ganha uma organização, "Verificar de novo" troca o 403 guardado no cache pela lista". Aposentado em 2026-12-16: uma conta sem organização não chega mais à tela de membros; vai para o onboarding (W6), e ORG-ONBOARD-02 toma o lugar.
