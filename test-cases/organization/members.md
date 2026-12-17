# Organização · Os membros e os papéis

A tela `/members` ("Papéis") do admin lista os membros da organização ativa com o papel. A tela `/users` ("Membros") segue editando o nome.

| ID | Scenario | Type | Level | Priority | Tags | Proof |
| --- | --- | --- | --- | --- | --- | --- |
| ORG-MEMBERS-01 | A lista de membros mostra só os da organização ativa, para cada papel dela | automated | integration | critical | security | `packages/auth/config/test/members.test.ts::the member list > shows only the members of the active organization, to each of its roles` |
| ORG-MEMBERS-02 | Depois da troca, a lista mostra os membros da organização que ficou ativa | automated | integration | critical | security | `packages/auth/config/test/members.test.ts::the member list > follows the switch: a member of two organizations sees the members of the one made active` |
| ORG-MEMBERS-03 | Pedir pelo id a lista de outra organização é recusado a quem não é membro dela | automated | integration | critical | security | `packages/auth/config/test/members.test.ts::the member list > refuses another organization named by id to someone who is not its member` |
| ORG-MEMBERS-04 | Só um papel com `member:update` troca o papel de um membro | automated | integration | critical | security | `packages/auth/config/test/members.test.ts::changing a role and removing a member follow ROLE_GRANTS > only a role with member:update changes the role of a member` |
| ORG-MEMBERS-05 | Só um papel com `member:delete` remove um membro | automated | integration | critical | security | `packages/auth/config/test/members.test.ts::changing a role and removing a member follow ROLE_GRANTS > only a role with member:delete removes a member` |
| ORG-MEMBERS-06 | Um papel com a permissão não troca nem remove o membro de outra organização | automated | integration | critical | security | `packages/auth/config/test/members.test.ts::changing a role and removing a member follow ROLE_GRANTS > a role with the grant still acts only on a member of its active organization` |
| ORG-MEMBERS-07 | Sem `organizationId`, o Better Auth recusa até o `owner`: o admin sempre manda a organização ativa | automated | integration | high | regression | `packages/auth/config/test/members.test.ts::changing a role and removing a member follow ROLE_GRANTS > without organizationId, the plugin refuses even the owner: the trap the admin works around` |
| ORG-MEMBERS-08 | O admin manda o id do membro e a organização ativa como texto ao trocar o papel e ao remover | automated | unit | high | regression | `apps/admin/test/organization.test.ts::the calls to the api > updateMemberRole and removeMember: send the membership id and the active organization as a string` |
| ORG-MEMBERS-09 | Sem membro ativo, o admin não escreve nada | automated | unit | normal | regression | `apps/admin/test/organization.test.ts::the calls to the api > updateMemberRole: without an active membership, nothing is written` |
| ORG-MEMBERS-10 | A lista do admin vem do mais antigo ao mais novo, com o papel e quem olha | automated | unit | normal | regression | `apps/admin/test/organization.test.ts::the calls to the api > listMembers: the members oldest first, with string ids and their role, and who is looking` |
| ORG-MEMBERS-11 | Sem organização ativa ou sem ser membro, a tela mostra "Sem permissão" com o motivo | automated | unit | high | security | `apps/admin/test/organization.test.ts::the calls to the api > listMembers: no active organization and not a member are the no-permission states` |
| ORG-MEMBERS-12 | Um `owner` ou `admin` troca o papel e remove os outros, nunca a própria linha | automated | integration | high | regression | `apps/admin/test/organization-pages.test.tsx::MembersPage > an owner or an admin changes the role of and removes everyone but themself` |
| ORG-MEMBERS-13 | Um `member` vê todos e o papel de cada um, sem controle | automated | integration | high | security | `apps/admin/test/organization-pages.test.tsx::MembersPage > a member sees every member and their role, with no control` |

## Lacunas

- A tela `/members` não tem spec de navegador: a spec do W6 pede prova de integração para AC7 e AC8, e a troca de papel e a remoção são provadas contra o Better Auth real. Decide: dono do repositório.
