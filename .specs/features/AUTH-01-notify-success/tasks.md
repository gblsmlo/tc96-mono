---
source: .specs/features/AUTH-01-notify-success/spec.md
criteria: AC-1, AC-2, AC-3, AC-4, AC-5
status: Draft
---

# AUTH-01 · Tarefas: sem toast de sucesso quando `onSuccess` sai da página

Uma fase só, fechada com `bun run check` verde e um PR (issue #76).

### Fase 1 · `notifySuccess` nos formulários e na web

- [x] T1 [AC-1, AC-3] Adicionar `notifySuccess?: boolean` (padrão `true`) a `SignInFormProps` e `SignUpFormProps`, e pular `ui.notify(authFeedback.<form>.success)` quando for `false` — `packages/auth/forms/src/sign-in-form.tsx`, `packages/auth/forms/src/sign-up-form.tsx`
  - Depends on: none
  - Done when: com `false`, o sucesso chama só `onSuccess`; sem a prop, nada muda.

- [x] T2 [AC-1, AC-2, AC-3] Testar cada formulário com Testing Library: com `notifySuccess={false}`, nenhum `notify` de sucesso e o de falha mantido; sem a prop, o de sucesso mantido — `packages/auth/forms/test/sign-in-form-notify-success.test.tsx`, `packages/auth/forms/test/sign-up-form-notify-success.test.tsx`
  - Depends on: T1
  - Done when: os testes passam, e o de `notifySuccess={false}` falha se a guarda sair.

- [x] T3 [P] [AC-4] Passar `notifySuccess={false}` nas páginas de login e cadastro da web, e afirmar a prop num teste da web sem DOM (a árvore de elementos da página) — `apps/web/src/features/auth/pages/*.tsx`, `apps/web/test/auth-pages.test.ts`
  - Depends on: T1
  - Done when: o teste lê `notifySuccess === false` no `SignInForm` e no `SignUpForm` das páginas.

- [x] T4 [P] [AC-5] Registrar a escolha e o porquê no README de `@tc96/auth-forms` (prop, exemplos e a seção do toast), e a regra da web no `AGENTS.md` — `packages/auth/forms/README.md`, `AGENTS.md`
  - Depends on: T1
  - Done when: o README descreve `notifySuccess`, a escolha contra o toast no destino e o motivo (#72).

- [x] T5 [AC-5] Rodar `bun run check` — raiz
  - Depends on: T2, T3, T4
  - Done when: `format:check`, `typecheck`, `test` e `test:tooling` terminam com código zero.
