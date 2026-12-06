# Authentication · Abuso e e-mail em produção

Origin: `.specs/features/AUTH-03-email-delivery/spec.md` (AC-6, AC-9, AC-10, AC-11, AC-12); `AGENTS.md`, seção Auth. Os cenários que cruzam várias features de auth (limite de tentativas por IP, token fora dos logs, nenhum e-mail real fora do provedor) ficam aqui. O limite de cada formulário fica na feature dele (AUTH-SIGNIN-11, AUTH-SIGNUP-11, AUTH-FORGOT-07).

| ID | Scenario | Origin | Type | Level | Priority | Tags | Proof |
| --- | --- | --- | --- | --- | --- | --- | --- |
| AUTH-ABUSE-01 | Com `NODE_ENV` vazio, o limite de tentativas fica ligado | AUTH-03 AC-12 | automated | integration | critical | security | `apps/api/test/compose-auth.test.ts::the rate limit, with NODE_ENV unset > composeAuth turns it on (the env defaults to production), where Better Auth alone would leave it off` |
| AUTH-ABUSE-02 | Com `AUTH_IP_ADDRESS_HEADERS`, cada IP tem o próprio balde de limite | AUTH-03 AC-10 | automated | integration | high | security | `packages/auth/config/test/rate-limit.test.ts::the rate limit of a password reset, in production > with ipAddressHeaders, each client IP gets its own bucket` |
| AUTH-ABUSE-03 | Sem `AUTH_IP_ADDRESS_HEADERS`, todos os clientes dividem um balde só | AUTH-03 AC-10 | automated | integration | high | security | `packages/auth/config/test/rate-limit.test.ts::the rate limit of a password reset, in production > without it, the header is not read and every client shares one bucket` |
| AUTH-ABUSE-04 | Em produção sem `AUTH_IP_ADDRESS_HEADERS`, a api avisa no boot | AUTH-03 AC-10 | automated | integration | normal | regression | `apps/api/test/compose-auth.test.ts::composeAuth > in production, warns at boot about a missing AUTH_IP_ADDRESS_HEADERS and an ignored MAIL_OUTBOX_FILE` |
| AUTH-ABUSE-05 | O token de um link de redefinição não aparece na telemetria da requisição | AUTH-03 AC-9 | automated | integration | critical | security | `apps/api/test/compose-auth.test.ts::a reset link in the request logs and spans > the token in GET /api/auth/reset-password/<token> reaches no log line, span name or span attribute` |
| AUTH-ABUSE-07 | Em produção, o log mailer não pode ser montado | AUTH-03 AC-11 | automated | unit | high | security | `apps/api/test/mail.test.ts::in production > the log mailer refuses to be built` |
| AUTH-ABUSE-08 | Em produção, `MAIL_OUTBOX_FILE` é ignorado com aviso no boot | AUTH-03 AC-11 | automated | integration | normal | regression | `apps/api/test/compose-auth.test.ts::composeAuth > in production, warns at boot about a missing AUTH_IP_ADDRESS_HEADERS and an ignored MAIL_OUTBOX_FILE` |
| AUTH-ABUSE-09 | Fora de produção, cada link vai para o log sem enviar e-mail | AUTH-03 AC-6 | automated | integration | normal | regression | `apps/api/test/mail.test.ts::devMailer outside production > with NODE_ENV=%s, logs each link and sends nothing` |
| AUTH-ABUSE-10 | Um admin da organização A não toma a conta do dono da organização B por troca de e-mail seguida de redefinição | AUTHZ-01 | automated | integration | critical | security | `apps/api/test/account-takeover.test.ts::an admin of organization A cannot take over the owner of organization B through an email change and a reset` |
| AUTH-ABUSE-11 | Em produção sem provedor de e-mail, a api não sobe | decisão do dono, 2026-12-06 | automated | integration | critical | security | `apps/api/test/compose-auth.test.ts::composeAuth > with NODE_ENV=production and no provider, refuses to boot` |

## Lacunas

- AUTH-ABUSE-02 e AUTH-ABUSE-03: provados só no pedido de redefinição. A regra do balde é a mesma para `/sign-in` e `/sign-up`, mas eles não têm teste (AUTH-SIGNIN-11, AUTH-SIGNUP-11).
- AUTH-ABUSE-10: a origem é o parágrafo de users do `AGENTS.md` (só a própria pessoa troca o e-mail, pelo `changeEmail` verificado) e o AUTHZ-01, sem um AC com número. Decide: dono do repositório, se a regra ganha um critério escrito.
- AUTH-ABUSE-11 muda o AC-6 do AUTH-03 ("nenhum sender em produção, com aviso no boot"), que ainda está assim no spec. Decide: dono do repositório, ao atualizar o spec.

## Aposentados

- AUTH-ABUSE-06: "Em produção sem sender, um pedido de redefinição não cria token". Aposentado em 2026-12-06: produção sem provedor deixou de existir (AUTH-ABUSE-11), e o teste que o provava saiu de `apps/api/test/mail.test.ts`. O link de reset fora do log de produção segue provado por AUTH-ABUSE-05 e AUTH-ABUSE-07.
