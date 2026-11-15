---
feature: auth-01-notify-success
adr: ADR-0003
source: issue #76 (auditoria de auth de 2026-11-14, achado m2)
status: Draft
---

# AUTH-01 · Sem toast de sucesso quando `onSuccess` sai da página

Legenda: **Fato** = lido no código, com `caminho:linha` (relativo à raiz do tc96-mono, em `origin/main` @ 7361c78); **Decidido** = escolhido pelo dono na issue #76.

### Resumo

`SignInForm` e `SignUpForm` de `@tc96/auth-forms` notificam o toast de sucesso e só depois chamam `onSuccess`. Na web, `onSuccess` é `redirectTo(PUBLIC_ADMIN_URL)`, um `window.location.assign`: a página descarrega no mesmo tick e o toast nunca aparece. Os dois formulários passam a aceitar `notifySuccess?: boolean` (padrão `true`); a web passa `false`. O toast de falha não muda.

### Objetivos e não objetivos

- **Objetivos:**
  1. `SignInForm` e `SignUpForm` aceitam `notifySuccess?: boolean`, padrão `true`; com `false`, o sucesso chama `onSuccess` sem `ui.notify(authFeedback.<form>.success)`.
  2. A falha continua notificando `authFeedback.<form>.failure(message)` e chamando `onError`, com qualquer valor de `notifySuccess`.
  3. As duas páginas de auth da web passam `notifySuccess={false}`.
  4. A escolha e o porquê ficam no README de `@tc96/auth-forms`.
- **Não objetivos:**
  - Mostrar o toast de sucesso no destino (o admin, no primeiro carregamento depois do login): depende de o admin adotar a sessão (#72), ainda não mergeado.
  - Mudar `@tc96/auth-hooks` ou `@tc96/auth-actions`: os hooks já não notificam nem navegam sozinhos.
  - Mudar os textos de `authFeedback`.

### Consome

| Item | De quem | Onde está definido |
| --- | --- | --- |
| `authFeedback.signIn` e `authFeedback.signUp` (`success`, `failure(message)`) | `@tc96/auth-actions` | `packages/auth/actions/README.md`, seção "Messages and toasts" |
| `useSignInForm` e `useSignUpForm` (`onSuccess`, `onError`) | `@tc96/auth-hooks` | `packages/auth/hooks/README.md` |
| `redirectTo` | `@tc96/auth-actions` | idem |

### Fornece

- **Shape (Decidido):** em `SignInFormProps` e `SignUpFormProps`, `notifySuccess?: boolean`. Ausente ou `true`: o comportamento de hoje (notifica, depois `onSuccess`). `false`: só `onSuccess`.
- **Invariantes:** a falha sempre notifica, uma vez, antes de `onError`; sem `ui.notify`, nenhum toast, como hoje. A lista de exports de runtime de `.` não muda (`test/entries.test.ts`): só o tipo das props ganha um campo.
- **Fato:** o toast de sucesso antes de `onSuccess` está em `packages/auth/forms/src/sign-in-form.tsx:33-35` e na mesma ordem em `sign-up-form.tsx`; a web passa `redirectTo` em `apps/web/src/features/auth/pages/sign-in-page.tsx` e `sign-up-page.tsx`.

### Critérios de aceitação

- AC-1: com `notifySuccess={false}`, um login (e um cadastro) bem-sucedido chama `onSuccess` e nunca chama `notify` com `authFeedback.signIn.success` (ou `signUp.success`).
- AC-2: com `notifySuccess={false}`, uma falha notifica `authFeedback.signIn.failure(message)` (ou `signUp.failure`) e chama `onError`.
- AC-3: sem a prop, o sucesso continua notificando `authFeedback.<form>.success`.
- AC-4: `SignInPage` e `SignUpPage` da web montam o formulário com `notifySuccess={false}`, e um teste da web o afirma.
- AC-5: o README de `@tc96/auth-forms` registra a escolha e o porquê; `bun run check` verde.

### Alternativas consideradas

- **Levar o toast ao destino** (o admin o mostra no primeiro carregamento depois do login): perdeu porque depende do admin com sessão (#72) e espalha o feedback do formulário por dois apps. Fica possível depois, sem mudar este pacote.
- **Inverter a ordem (`onSuccess` antes do toast)**: não resolve, porque a navegação descarrega a página do mesmo jeito.
