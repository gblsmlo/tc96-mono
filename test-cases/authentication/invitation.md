# Authentication · Convite

Origin: `.specs/features/AUTH-03-email-delivery/spec.md` (AC-1, AC-4); `.specs/features/AUTHZ-01-access/spec.md`; issue #80, jornada 7. Listar, aceitar ou recusar um convite exige e-mail verificado (`requireEmailVerificationOnInvitation: true`, `packages/auth/config/src/create-auth.ts:149`), porque os ids dos convites são seriais. O convite vale 48 h, o padrão do Better Auth 1.7.14 (`node_modules/better-auth/dist/plugins/organization/adapter.mjs:734`, `invitationExpiresIn || 172800`).

| ID | Scenario | Origin | Type | Level | Priority | Tags | Proof |
| --- | --- | --- | --- | --- | --- | --- | --- |
| AUTH-INVITE-01 | Criar um convite o entrega ao sender | AUTH-03 AC-4 | automated | integration | high | regression | `packages/auth/config/test/email.test.ts::with sendInvitationEmail > creating an invitation hands it to the sender; only a verified recipient accepts it, with the invited role` |
| AUTH-INVITE-02 | Um destinatário sem e-mail verificado não lista os convites | AUTH-03 AC-4 | automated | integration | critical | security | `packages/auth/config/test/email.test.ts::with sendInvitationEmail > creating an invitation hands it to the sender; only a verified recipient accepts it, with the invited role` |
| AUTH-INVITE-03 | Um destinatário sem e-mail verificado não aceita o convite | AUTH-03 AC-4, #80 jornada 7 | automated | integration | critical | security | `packages/auth/config/test/email.test.ts::with sendInvitationEmail > creating an invitation hands it to the sender; only a verified recipient accepts it, with the invited role` |
| AUTH-INVITE-04 | Ao aceitar, o destinatário vira membro com o papel do convite | AUTH-03 AC-4, #80 jornada 7 | automated | e2e | critical | regression | `apps/playwright/src/e2e/auth/invitation.e2e.ts::an invited email accepts only after verifying it, and becomes a member with the role` |
| AUTH-INVITE-05 | Um `member` não cria convite | AUTHZ-01 | automated | integration | critical | security | `packages/auth/config/test/access.test.ts::createAuth: the organization plugin > refuses an invitation from a member, and accepts one from an admin` |
| AUTH-INVITE-06 | Sem sender de convite, o destinatário não consegue usar o convite | AUTH-03 AC-1 | automated | integration | normal | regression | `packages/auth/config/test/email.test.ts::without senders > an invitation is created, but its recipient can neither list nor accept it: invitations stay unusable` |
| AUTH-INVITE-07 | Um convite com mais de 48 h não é aceito | decisão do dono, 2026-12-06 | automated | integration | high | security | `packages/auth/config/test/email.test.ts::link and invitation lifetimes > an invitation is accepted one second before its 48 hours end, and refused one second after` |

## Lacunas

- AUTH-INVITE-04: a regra também é provada em integração (`email.test.ts:195`, a mesma prova de AUTH-INVITE-01). O e2e fica porque prova a jornada com a verificação pelo link real.
- Inferência: a web não tem tela para aceitar um convite (nenhum arquivo de `apps/web/src` cita convite), então hoje o aceite só existe pela api. Quando a tela existir, ela ganha cenários aqui. Decide: dono do repositório.
