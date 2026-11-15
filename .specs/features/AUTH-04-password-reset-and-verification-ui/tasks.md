---
source: .specs/features/AUTH-04-password-reset-and-verification-ui/spec.md
criteria: AC-1, AC-2, AC-3, AC-4, AC-5, AC-6
status: Draft
---

# AUTH-04 · Tarefas: redefinição de senha e verificação de e-mail no cliente da família

Uma fase só, fechada com `bun run check` verde e um PR (issue #71, parte B).

### Fase 1 · Contrato, ações, hooks e formulários

- [x] T1 [AC-2] Adicionar `resetTokenSchema` e `validateResetToken` num arquivo de domínio, com os tipos `RequestPasswordResetInput` e `ResetPasswordInput`, e fixá-los no `entries.test.ts` — `packages/auth/schemas/src/validators/password-reset.ts`, `packages/auth/schemas/test/password-reset.test.ts`
  - Depends on: none
  - Done when: um token vazio é recusado com a mensagem pt-BR, e o `ResetPasswordForm` usa o validador.

- [x] T2 [AC-1, AC-2] Ampliar `AuthClient` (`requestPasswordReset`, `resetPassword`, `signUp.email` com `callbackURL` e `data.token`), `AuthErrorLike.status`, `SignUpResult`, as mensagens e o `authFeedback` — `packages/auth/actions/src/auth-client.ts`, `auth-messages.ts`, `auth-feedback.ts`
  - Depends on: T1
  - Done when: o cliente real do Better Auth satisfaz `AuthClient` no `typecheck`.

- [x] T3 [AC-1, AC-2] `signUpWithEmail` resolve `verificationRequired`; ações `requestPasswordReset` e `resetPassword`; testes com dublê e com o cliente real (`customFetchImpl`) — `packages/auth/actions/src/*.ts`, `packages/auth/actions/test/*.test.ts`
  - Depends on: T2
  - Done when: cada falha resolve com a mensagem pt-BR e `token: null` dá `verificationRequired: true`.

- [x] T4 [AC-3, AC-4] `useSignUpForm` com `onVerificationRequired` e `callbackURL`; hooks `useRequestPasswordResetForm` e `useResetPasswordForm` — `packages/auth/hooks/src/*.ts`, `packages/auth/hooks/test/*.test.tsx`
  - Depends on: T3
  - Done when: com verificação exigida `onSuccess` nunca roda, e cada hook cobre sucesso, falhas e `isSubmitting`.

- [x] T5 [AC-3, AC-4, AC-5] `SignUpForm` com `onVerificationRequired`; `RequestPasswordResetForm` e `ResetPasswordForm` com o erro ligado por `aria-describedby` — `packages/auth/forms/src/*.tsx`, `packages/auth/forms/test/*.test.tsx`
  - Depends on: T4
  - Done when: os testes com Testing Library sob StrictMode passam, incluindo o token expirado ou usado.

- [x] T6 [AC-6] Atualizar os `entries.test.ts` e os READMEs de `schemas`, `actions`, `hooks` e `forms`, e rodar `bun run check` — raiz
  - Depends on: T5
  - Done when: `format:check`, `typecheck`, `test` e `test:tooling` terminam com código zero.
