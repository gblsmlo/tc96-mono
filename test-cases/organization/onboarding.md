# Organização · O onboarding e a primeira organização

Quem não tem organização nunca vê "Sem permissão" no admin: toda página privada leva à tela de onboarding, que pede o nome da organização. Quem chega por um convite entra só na organização que convidou ([invitation.md](../authentication/invitation.md)).

| ID | Scenario | Type | Level | Priority | Tags | Proof |
| --- | --- | --- | --- | --- | --- | --- |
| ORG-ONBOARD-01 | Quem acaba de se cadastrar e confirma o e-mail abre o admin no onboarding, sem "Sem permissão", e a organização que nomeia ali leva às tasks | automated | e2e | critical | regression | `apps/playwright/src/auth/sign-up.e2e.ts::a new email creates the account, waits on "confirme seu e-mail", verifies it through the emailed link, lands on the onboarding screen, and sees the tasks once it names its organization` |
| ORG-ONBOARD-02 | Uma conta sem organização que abre `/tasks`, `/users` ou `/invitations` vai para o onboarding | automated | e2e | critical | regression | `apps/playwright/src/organization/onboarding.e2e.ts::an account with no organization lands on the onboarding screen from any private page, never on "Sem permissão"` |
| ORG-ONBOARD-03 | A guarda manda quem não tem organização ao onboarding, de qualquer página privada | automated | unit | critical | regression | `apps/admin/test/organization.test.ts::requireOrganization > sends a person with no organization to the onboarding screen, never to a page answering 403` |
| ORG-ONBOARD-04 | Quem não tem organização fica no onboarding, sem redirect em laço | automated | unit | high | regression | `apps/admin/test/organization.test.ts::requireOrganization > lets a person with no organization stay on the onboarding screen` |
| ORG-ONBOARD-05 | Quem tem organização passa pela guarda em qualquer página | automated | unit | high | regression | `apps/admin/test/organization.test.ts::requireOrganization > answers the organizations to whoever has one, on any page, the onboarding screen included` |
| ORG-ONBOARD-06 | A tela de onboarding pede só o nome da organização | automated | integration | normal | regression | `apps/admin/test/organization-pages.test.tsx::OnboardingPage > asks only for the name of the organization, never says "Sem permissão"` |
| ORG-ONBOARD-07 | Quem cria a organização é `owner` dela, e ela vira a ativa | automated | integration | critical | security | `packages/auth/config/test/access.test.ts::createAuth: the organization plugin > any signed-in user creates an organization and becomes its owner, with it active` |
| ORG-ONBOARD-08 | Criar pela tela de onboarding faz a conta `owner` e abre as tasks da organização nova | automated | e2e | critical | regression | `apps/playwright/src/organization/onboarding.e2e.ts::the onboarding screen creates the organization, its creator is the owner, and the admin opens on its tasks` |
| ORG-ONBOARD-09 | Criar manda o nome e um slug feito dele; uma recusa do Better Auth volta como valor, com o código | automated | unit | high | regression | `apps/admin/test/organization.test.ts::the calls to the api > createOrganization: sends the name and a slug made from it, and answers the organization` |
| ORG-ONBOARD-10 | O slug tira acentos e junta o resto com hífen, e um nome sem letra cai no sufixo | automated | unit | normal | regression | `packages/auth/schemas/test/organization.test.ts::organizationSlug > cuts a long name, and falls back to the suffix for a name with no letter or digit` |

## Lacunas

- ORG-ONBOARD-09: a recusa tem prova própria (`createOrganization: a refusal of Better Auth is a value with its code`), na mesma suíte. Decide: quem mexer em `organization.test.ts` da próxima vez.
