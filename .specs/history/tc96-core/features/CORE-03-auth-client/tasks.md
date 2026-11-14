---
source: .specs/features/CORE-03-auth-client/spec.md
criteria: AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8
status: Draft
depends: CORE-01
---

# CORE-03 · Tarefas: família auth do tc96-core, lado cliente

Ordem de construção dos pacotes `packages/auth/{actions,hooks,forms}`, da adoção na web do tc96-mono e da release `core-auth-v0.2.0`. As decisões do planejador de 2026-11-07 estão tratadas como decididas. Tarefas com `(proposto)` no vínculo são ordem inferida, não dada pela entrada.

### Fase 1 · Setup

Feito em 2026-11-07 no branch `feat/core-auth-client` (commit `4d84e1c`): catálogo com `happy-dom` 21.0.4, `@happy-dom/global-registrator` 21.0.4, `@testing-library/react` 16.3.3, `@testing-library/user-event` 14.6.8 e `@testing-library/dom` 10.4.2 (peer obrigatório); `hooks` e `forms` com `bunfig.toml` e `test/dom.ts` próprios.

- [x] T1 [—] Fixar em versão exata, no catálogo raiz, `happy-dom`, `@testing-library/react` e `@testing-library/user-event`, nas versões estáveis vigentes no dia da instalação — `package.json` (raiz, catálogo)
  - Depends on: none
  - Done when: os três aparecem no catálogo raiz com versão exata e o `bun install` do workspace fecha sem erro.

- [x] T2 [—] Criar o pacote `hooks` com `package.json`, `README.md` inicial e o preload de DOM: `bunfig.toml` com `[test] preload = ["./test/dom.ts"]` e `test/dom.ts` registrando happy-dom — `packages/auth/hooks`
  - Depends on: T1
  - Done when: `bun test` em `hooks` sobe com `document` definido; a prova de uso é o primeiro teste de hook (T16).

- [x] T3 [—] Criar o pacote `forms` com `package.json`, `README.md` inicial e o preload de DOM: `bunfig.toml` com `[test] preload = ["./test/dom.ts"]` e `test/dom.ts` registrando happy-dom — `packages/auth/forms`
  - Depends on: T1, T2
  - Done when: `bun test` em `forms` sobe com `document` definido; a prova de uso é o primeiro teste de componente (T19).

### Fase 2 · Fundação (actions; AC-1)

Feito em 2026-11-07 (commit `9ba5af8`): `@tc96/core-auth-actions` com 48 testes em 13 arquivos; `proxyAuthRequest` aceita `{ fetch }` como terceiro argumento opcional; fallback de `signOut` = "Não foi possível sair."; prova de tipo de que o `createAuthClient` de `better-auth/client` satisfaz `AuthClient`. Review (`backend-review`): request changes → aplicado em `f4346ab`: `proxyAuthRequest` recusa caminhos `//` e origens diferentes de `apiUrl` (que precisa ser uma origem sem caminho), remove os hop-by-hop da RFC 9110 §7.6.1 na ida e `transfer-encoding`/`keep-alive`/`connection` na volta; `Object.hasOwn` nas mensagens; spy de navegação no sign-out pelo proxy; peer `better-auth` removido do `actions` (54 testes).

- [x] T4 [AC-1] Criar o pacote `actions` com `package.json` (`exports` `"."`, peer `better-auth ^1.7.14`, dependência `@tc96/core-auth-schemas: workspace:*`, sem React), `tsconfig.json`, `tsconfig.build.json`, `README.md` inicial e os tipos `AuthClient` (reduzido a `signIn.email`, `signUp.email`, `signOut`, `getSession`), `AuthErrorLike`, `AuthResult` e `AuthFeedbackToast` em `src/auth-client.ts`, reexportados por `src/index.ts` — `packages/auth/actions`
  - Depends on: T1
  - Done when: `tsc --noEmit` do pacote passa e `AuthResult` admite só `{ ok: true }` ou `{ ok: false, message, code?, field?: 'email' }`.

- [x] T5 [AC-1] Mapear os seis códigos de erro para texto pt-BR com `authErrorMessage(error, fallback)` e `EMAIL_TAKEN_CODE` em `src/auth-messages.ts`, movendo para `test/auth-messages.test.ts` os testes de `authErrorMessage` de `tc96-mono/apps/web/test/auth-feedback.test.ts` — `packages/auth/actions/src/auth-messages.ts`
  - Depends on: T4
  - Done when: `bun test test/auth-messages.test.ts` passa; código conhecido vence `error.message`, e sem código nem mensagem cai no fallback.

- [x] T6 [AC-1] Montar `authFeedback` (entrar e criar conta, falha e sucesso, com os títulos e descrições atuais) em `src/auth-feedback.ts`, movendo para `test/auth-feedback.test.ts` os testes de `authFeedback` da web — `packages/auth/actions/src/auth-feedback.ts`
  - Depends on: T4
  - Done when: `bun test test/auth-feedback.test.ts` passa com "Falha ao entrar", "Bem-vindo de volta", "Falha ao criar conta" e "Conta criada".

- [x] T7 [AC-1] Entrar por e-mail em `signInWithEmail(client, input)`: trim no e-mail; erro do cliente vira `AuthResult` com `ok: false`, `code` e mensagem de `authErrorMessage` (fallback 'Não foi possível autenticar.'), em `src/sign-in-with-email.ts`, com `test/sign-in-with-email.test.ts` sobre cliente falso — `packages/auth/actions/src/sign-in-with-email.ts`
  - Depends on: T5
  - Done when: o teste prova o trim e que credencial inválida volta como `ok: false` sem lançar.

- [x] T8 [AC-1] Criar conta por e-mail em `signUpWithEmail(client, input)`: trim em nome e e-mail; fallback 'Não foi possível criar a conta.'; `field: 'email'` só quando `code === EMAIL_TAKEN_CODE`, em `src/sign-up-with-email.ts`, com `test/sign-up-with-email.test.ts` — `packages/auth/actions/src/sign-up-with-email.ts`
  - Depends on: T5
  - Done when: e-mail já cadastrado volta com `field: 'email'`, e outra falha volta com `ok: false` sem `field`, ambas sem lançar.

- [x] T9 [AC-1] Encerrar a sessão em `signOut(client)`, devolvendo `AuthResult` em vez de lançar, em `src/sign-out.ts`, com `test/sign-out.test.ts` — `packages/auth/actions/src/sign-out.ts`
  - Depends on: T5
  - Done when: a saída bem-sucedida devolve `{ ok: true }` e a falha do cliente devolve `ok: false` com mensagem, sem lançar.

- [x] T10 [AC-1] Redirecionar com `redirectTo(url)` (`window.location.assign`, a única função do pacote que toca `window`) em `src/redirect-to.ts`, com `test/redirect-to.test.ts` — `packages/auth/actions/src/redirect-to.ts`
  - Depends on: T4
  - Done when: o teste confirma que a URL recebida vai para `window.location.assign`.

- [x] T11 [AC-1] Montar a URL de login com `loginUrl(webUrl, { returnTo?, path = '/sign-in' })`, com `returnTo` em `?redirect=`, em `src/login-url.ts`, com `test/login-url.test.ts` — `packages/auth/actions/src/login-url.ts`
  - Depends on: T4
  - Done when: `loginUrl(webUrl)` gera o caminho `/sign-in`, e com `returnTo` acrescenta `?redirect=` com o valor.

- [x] T12 [AC-1] Repassar `/api/auth/*` com `proxyAuthRequest(request, apiUrl)`: remove `host`, `connection` e `content-length`, segue com `redirect: 'manual'`, devolve sem `content-encoding` e `content-length`, e deixa a falha de rede chegar ao chamador; em `src/proxy-auth-request.ts`, com `test/proxy-auth-request.test.ts` (`Request` real e `fetch` falso) — `packages/auth/actions/src/proxy-auth-request.ts`
  - Depends on: T4
  - Done when: o teste prova os headers removidos, método e corpo preservados, `redirect: 'manual'` e o erro de rede propagado.

- [x] T13 [AC-1] Ler a sessão em `GET /me` com `fetchSessionUser<TUser>(apiUrl, cookie, { path = '/me', fetch })`: 200 devolve o usuário, 401 devolve `null`, outro status lança com o status; em `src/fetch-session-user.ts`, com `test/fetch-session-user.test.ts` — `packages/auth/actions/src/fetch-session-user.ts`
  - Depends on: T4
  - Done when: o teste cobre 200, 401 e 500 com o comportamento descrito.

- [x] T14 [AC-1] Encerrar a sessão pelo proxy com `signOutThroughProxy(proxyBase = '/api/auth', fetch)`: `POST ${proxyBase}/sign-out`, lança em `!ok`, sem redirect; em `src/sign-out-through-proxy.ts`, com `test/sign-out-through-proxy.test.ts` — `packages/auth/actions/src/sign-out-through-proxy.ts`
  - Depends on: T4
  - Done when: o teste prova o método, o caminho, o lançamento em `!ok` e a ausência de navegação.

### Fase 3 · AC-2 (hooks)

Feito em 2026-11-07 (commit `23d5362`): 30 testes; `useRedirectSignedIn` depende de `[Boolean(data), url]`; `setFieldMeta` vem do `formApi` do submit. `frontend-review`: approve, achados Low aplicados (ver Fase 4).

- [x] T15 [AC-2] Criar o cliente Better Auth num lugar só: `createAuthClient(options: { baseURL })` reexportado de `better-auth/react`, com `AuthReactClient = ReturnType<typeof createAuthClient>`, em `src/auth-client.ts` e na linha de `src/index.ts` — `packages/auth/hooks/src/auth-client.ts`
  - Depends on: T2, T4
  - Done when: `tsc --noEmit` aceita `AuthReactClient` onde se espera `AuthClient` de `@tc96/core-auth-actions`.
  - (o `exports` aponta para `dist/`, como em toda a família: o build de `actions` entra antes do seu `pack.test.ts`)

- [x] T16 [AC-2] Montar o formulário de entrar `useSignInForm({ client, onSuccess, onError })` em TanStack Form, com `revalidateLogic()`: no submit chama `signInWithEmail` e depois `onSuccess`, ou `onError` com o `AuthResult`; em `src/use-sign-in-form.ts`, com `test/use-sign-in-form.test.tsx` sobre happy-dom e cliente falso — `packages/auth/hooks/src/use-sign-in-form.ts`
  - Depends on: T2, T7
  - Done when: o submit com cliente falso chama a ação e `onSuccess`; a falha chama `onError` com `{ ok: false, message }`; nenhum toast nem navegação.

- [x] T17 [AC-2] Montar o formulário de criar conta `useSignUpForm({ client, onSuccess, onError })`: mesma lógica de T16, e quando `result.field === 'email'` grava `errorMap.onSubmit` do campo `email` com `form.setFieldMeta`; em `src/use-sign-up-form.ts`, com `test/use-sign-up-form.test.tsx` — `packages/auth/hooks/src/use-sign-up-form.ts`
  - Depends on: T2, T8
  - Done when: e-mail já cadastrado grava a mensagem no campo `email` e chama `onError`; o sucesso chama `onSuccess`.

- [x] T18 [AC-2] Ler a sessão com `useSession(client)` (vai para `client.useSession()`) e redirecionar quem já entrou com `useRedirectSignedIn(client, url): boolean`, que chama `redirectTo(url)` quando há sessão e devolve `isPending || Boolean(data)`; em `src/use-session.ts` e `src/use-redirect-signed-in.ts`, com `test/use-redirect-signed-in.test.tsx` — `packages/auth/hooks/src/use-redirect-signed-in.ts`
  - Depends on: T2, T10
  - Done when: com sessão simulada, `redirectTo` é chamado com a URL; sem sessão, não é chamado.

### Fase 4 · AC-3 (forms)

Feito em 2026-11-07 (commit `50001d4`): 47 testes; mesclagem de rótulos em `merge-auth-form-labels.ts` interno; build com `NODE_ENV=production` (ver spec, item 5). `frontend-review`: approve; correções Low (label/input associados na UI falsa, teste do erro de e-mail sumindo ao editar, READMEs) aplicadas no commit seguinte.

- [x] T19 [AC-3] Definir o contrato de UI: tipo `AuthFormsUi`, `AuthFormsProvider({ ui, children })` e `useAuthFormsUi()`, que fora do provider lança `Error('useAuthFormsUi: wrap the form in <AuthFormsProvider ui={...}>')`; em `src/auth-forms-ui.ts` e `src/auth-forms-provider.tsx`, com `test/auth-forms-provider.test.tsx` — `packages/auth/forms/src/auth-forms-provider.tsx`
  - Depends on: T3
  - Done when: `useAuthFormsUi` fora do provider lança a mensagem decidida e, dentro dele, devolve a `ui` injetada.

- [x] T20 [AC-3] Definir os rótulos pt-BR por padrão (`AuthFormLabels` com os nove defaults da spec) e a mesclagem parcial sobre eles, em `src/auth-form-labels.ts`, com `test/auth-form-labels.test.ts` — `packages/auth/forms/src/auth-form-labels.ts`
  - Depends on: T3
  - Done when: um `labels` com uma só chave sobrescreve esse rótulo e mantém os demais defaults.

- [x] T21 [AC-3] Montar o `SubmitButton` interno: `form.Subscribe` em `isSubmitting` renderiza `<div className="grid">` com o `Button` em `loading` e `type="submit"`; em `src/submit-button.tsx`, com `test/submit-button.test.tsx` — `packages/auth/forms/src/submit-button.tsx`
  - Depends on: T19
  - Done when: durante o envio o botão aparece com `loading` e `type="submit"`.

- [x] T22 [AC-3] Renderizar `SignInForm({ client, onSuccess, onError?, labels? })` com os campos e-mail e senha: `autoComplete`, `inputMode="email"`, `type`, `Field invalid`, `FieldLabel`, `FieldError match`, validadores de `@tc96/core-auth-schemas`, e a senha em `ui.PasswordInput` ou, sem ele, `Input` com `type="password"`; em `src/sign-in-form.tsx`, com `test/sign-in-form.test.tsx` — `packages/auth/forms/src/sign-in-form.tsx`
  - Depends on: T16, T19, T20, T21
  - Done when: rótulos e placeholders default e sobrescritos aparecem; `type="email"`, `autoComplete` e `inputMode` estão corretos; sem `PasswordInput` o campo de senha é `Input type="password"`.

- [x] T23 [AC-3] Enviar o formulário de entrar: chama o cliente com o e-mail trimado; no sucesso chama `notify` com `authFeedback.signIn.success` e `onSuccess`; na senha errada chama `notify` de falha e `onError` com o `AuthResult`; em `src/sign-in-form.tsx`, com os casos em `test/sign-in-form.test.tsx` — `packages/auth/forms/src/sign-in-form.tsx`
  - Depends on: T22
  - Done when: o teste prova o trim, o `onSuccess` no sucesso, e `notify` de falha mais `onError` na senha errada.

- [x] T24 [AC-3] Renderizar `SignUpForm({ client, onSuccess, onError?, labels? })` com nome, e-mail e senha: `autoComplete` `name`, `email` e `new-password`, validadores, rótulos default e sobrescritos; em `src/sign-up-form.tsx`, com `test/sign-up-form.test.tsx` — `packages/auth/forms/src/sign-up-form.tsx`
  - Depends on: T17, T19, T20, T21
  - Done when: os três campos aparecem com rótulos, placeholders e `autoComplete` corretos, e um `labels` parcial mantém os defaults.

- [x] T25 [AC-3] Enviar o formulário de criar conta: no sucesso chama `notify` e `onSuccess`; e-mail já cadastrado mostra o erro no campo `email` e chama `notify` de falha; em `src/sign-up-form.tsx`, com os casos em `test/sign-up-form.test.tsx` — `packages/auth/forms/src/sign-up-form.tsx`
  - Depends on: T24
  - Done when: o teste prova o erro no campo `email` e o `notify` de falha para e-mail já cadastrado.

### Fase 5 · AC-4 (build, pack e lint dos três)

Coberta em 2026-11-07 pelos próprios commits das Fases 2 a 4: `test/pack.test.ts` nos três (o `actions` ficou sem peers, por decisão do review), `test/entries.test.ts` com guard de bundle, `scripts/boundaries.test.ts` lendo os três, `bun run check` verde com os seis pacotes.

- [x] T26 [P] [AC-4] Gerar `dist/` de `actions` e provar o pacote: `bun run build`, e `test/pack.test.ts` confere que `bun pm pack` traz só `dist/`, `package.json` e `README.md`, com `exports` `"."` e peer `better-auth` — `packages/auth/actions`
  - Depends on: T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14
  - Done when: o build passa e o teste de pack confere a lista de arquivos e os peers.

- [x] T27 [AC-4] Gerar `dist/` de `hooks` e provar o pacote com `test/pack.test.ts`: só `dist/`, `package.json` e `README.md`; peers `react`, `@tanstack/react-form` e `better-auth` — `packages/auth/hooks`
  - Depends on: T18, T26 (proposto)
  - Done when: o build passa e o teste de pack confere a lista de arquivos e os três peers.

- [x] T28 [AC-4] Gerar `dist/` de `forms` e provar o pacote com `test/pack.test.ts`: só `dist/`, `package.json` e `README.md`; peers `react` e `@tanstack/react-form` — `packages/auth/forms`
  - Depends on: T25, T27 (proposto)
  - Done when: o build passa e o teste de pack confere a lista de arquivos e os dois peers.

- [x] T29 [P] [AC-4] Confirmar em `scripts/boundaries.test.ts` (e no `[lint]` do `bunfig.toml`, ADR-0004) que `packages/auth/{actions,hooks,forms}` estão sob as regras de direção `forms → hooks → actions → schemas` e que `forms` não importa componente de UI — `vite.config.ts` (regras `no-restricted-imports` já presentes)
  - Depends on: T14, T18, T25
  - Done when: o teste de fronteiras do tc96-core (`scripts/boundaries.test.ts`) passa sobre os três pacotes e acusa um import de `@tc96/ui` dentro de `forms`.

- [x] T30 [AC-4] Rodar `bun run check` do tc96-core e deixá-lo verde com os três pacotes novos — `tc96-core` (raiz)
  - Depends on: T26, T27, T28, T29
  - Done when: `bun run check` termina com código de saída zero.

### Fase 6 · AC-5 (release 0.2.0)

Nota de 2026-11-07: nada foi publicado ainda (sem registro npm), então os seis pacotes seguem em `0.1.0` em lockstep e a primeira release (`core-auth-v0.1.0`) publica os seis de uma vez; T31 (bump para 0.2.0) não se aplica, T32 está feita (`AUTH_PACKAGES` com os seis, lido por `publish.yml`), e T33 vira a própria T22 da CORE-01, bloqueada pelo registro e pelo `NPM_TOKEN`.

- [ ] T31 [AC-5] Subir os seis pacotes da família para `0.2.0` no mesmo commit (lockstep): `schemas`, `config` e `api` sem mudança de API; `actions`, `hooks` e `forms` novos — `package.json` dos seis pacotes em `packages/auth/*`
  - Depends on: T30
  - Done when: os seis `package.json` marcam `0.2.0`.
  - (ADR-0003 `Accepted` pelo dono em 2026-11-07; a release ainda passa pelo go-ahead do dono no fluxo `npm-release`)

- [x] T32 [AC-5] Incluir `actions`, `hooks` e `forms` na ordem de publicação de `.github/workflows/publish.yml`: `schemas`, `config`, `api`, `actions`, `hooks`, `forms` — `.github/workflows/publish.yml` e `scripts/release.ts`
  - Depends on: T31
  - Done when: a ordem do workflow tem os seis pacotes nessa sequência.
  - (a lista ordenada da família vive em `scripts/auth-family.ts` (`AUTH_PACKAGES`), lida por `scripts/release.ts`, por `publish.yml` e pelo consumer check; acrescentar `actions`, `hooks` e `forms` a ela é a única mudança)

- [ ] T33 [AC-5] Publicar a release `core-auth-v0.2.0` e confirmar os seis pacotes em `0.2.0` com provenance — release GitHub `core-auth-v0.2.0` (dispara `publish.yml`)
  - Depends on: T32; CORE-01 concluída (`schemas` e `config` publicados, api do tc96-mono no core), dependência declarada pela entrada
  - Done when: `npm view @tc96/core-auth-forms version` responde `0.2.0` e os seis pacotes têm provenance.

### Fase 7 · AC-6 (adoção na web do tc96-mono, em um PR, com a documentação do AC-8)

Feito em 2026-11-07 no tc96-mono, branch `feat/core-auth-web` (empilhado sobre `feat/core-auth-adoption`; commits `c98e54b` vendor e `3733bc6` web): tarballs `0.1.0` de `actions`, `hooks` e `forms` em `vendor/tc96-core/` (`file:` + `overrides`), `apps/web` com `auth-forms-ui.ts` injetando `Form`/`Field`/`FieldLabel`/`FieldError`/`Input`/`Button` do `@tc96/ui`, `PasswordField` e `toastManager.add`, sem adaptador; páginas montando `SignInForm`/`SignUpForm` do core; feature local removida; `zod` declarado na web; `check` verde (web com 2 testes novos do contrato de UI) e `build:web` com SSR dos formulários.

- [x] T34 [AC-6] Trocar as dependências de `@tc96/web` por `@tc96/core-auth-forms`, `@tc96/core-auth-hooks` e `@tc96/core-auth-actions` em `0.2.0`, mantendo `better-auth` e `@tanstack/react-form` como peers explícitos, e atualizar o `bun.lock` — `tc96-mono/apps/web/package.json` e `tc96-mono/bun.lock`
  - Depends on: T33
  - Done when: `bun install` no tc96-mono fecha o `bun.lock` com os três pacotes em `0.2.0`.

- [x] T35 [AC-6] Criar `apps/web/src/features/auth/lib/auth-forms-ui.ts` com `authFormsUi: AuthFormsUi`: `Form`, `Field`, `FieldLabel`, `FieldError`, `Input` e `Button` do `@tc96/ui`, `PasswordInput` = `PasswordField` de `components/password-field`, `notify` = `toastManager.add` de `@tc96/ui/toast`; o nome do arquivo segue a `FSD-NAME-01` — `tc96-mono/apps/web/src/features/auth/lib/auth-forms-ui.ts`
  - Depends on: T34
  - Done when: a web compila com `authFormsUi` tipado como `AuthFormsUi`.

- [x] T36 [AC-6] Trocar `lib/auth-client.ts` por `createAuthClient({ baseURL: import.meta.env.PUBLIC_API_URL })` vindo de `@tc96/core-auth-hooks` — `tc96-mono/apps/web/src/features/auth/lib/auth-client.ts`
  - Depends on: T34
  - Done when: a web compila com o cliente do pacote, tendo `PUBLIC_API_URL` como base.

- [x] T37 [AC-6] Montar `SignInForm` em `pages/sign-in-page.tsx` dentro de `<AuthFormsProvider ui={authFormsUi}>`, com `onSuccess={() => redirectTo(import.meta.env.PUBLIC_ADMIN_URL)}` (`redirectTo` de `@tc96/core-auth-actions`), no lugar do formulário local — `tc96-mono/apps/web/src/features/auth/pages/sign-in-page.tsx`
  - Depends on: T35, T36
  - Done when: a página de entrar renderiza o `SignInForm` do core dentro do provider.

- [x] T38 [AC-6] Montar `SignUpForm` em `pages/sign-up-page.tsx` com o mesmo padrão de T37 (provider, `authFormsUi` e `onSuccess` para o admin, como na spec) — `tc96-mono/apps/web/src/features/auth/pages/sign-up-page.tsx`
  - Depends on: T35, T36
  - Done when: a página de criar conta renderiza o `SignUpForm` do core dentro do provider.

- [x] T39 [AC-6] Remover a feature local substituída: `components/sign-in-form.tsx`, `components/sign-up-form.tsx`, `components/submit-button.tsx`, `hooks/use-sign-in-form.ts`, `hooks/use-sign-up-form.ts`, `lib/validators.ts`, `lib/feedback.ts`, `lib/redirect.ts` e `test/auth-feedback.test.ts` — `tc96-mono/apps/web/src/features/auth`
  - Depends on: T37, T38
  - Done when: `apps/web/src/features/auth` tem só `index.ts`, `pages/*`, `lib/auth-client.ts` e `lib/auth-forms-ui.ts`.

- [x] T40 [AC-6] Rodar `bun run check` e `bun run build:web` do tc96-mono e deixá-los verdes, com a compilação e o SSR do Astro com os formulários; o `test` da web pode ficar sem testes — `tc96-mono` (raiz e `apps/web`)
  - Depends on: T39
  - Done when: os dois comandos terminam com código de saída zero.

- [x] T41 [AC-8] Atualizar `tc96-mono/AGENTS.md` (linha 3 com os seis pacotes; parágrafo Auth dizendo que a web monta `SignInForm`/`SignUpForm` do core com a UI do `@tc96/ui` injetada por `AuthFormsProvider`, e que validação, mensagens e ações vêm do core) e `tc96-mono/README.md` (contagem de testes e os seis pacotes) — `tc96-mono/AGENTS.md` e `tc96-mono/README.md`
  - Depends on: T39 (proposto)
  - Done when: os dois arquivos citam os seis pacotes e descrevem a injeção de UI, e a contagem de testes do README está atual.

### Fase 8 · AC-7 (UAT de e-mail)

- [ ] T42 [AC-7] Fazer a UAT de e-mail de ponta a ponta: `docker compose up -d db`, copiar os `.env.example`, `bun run db:migrate`, `bun run dev`; criar conta em `http://localhost:3000/sign-up` e sair; entrar em `http://localhost:3000/sign-in` e chegar a `http://localhost:4000`; `GET /me` com o cookie devolve o usuário; senha errada mostra o toast "Falha ao entrar" e não cria sessão; e-mail já cadastrado mostra o erro no campo e o toast "Falha ao criar conta"; resultado registrado no PR — `tc96-mono` (`:3000`, `:4000`, `:3001`)
  - Depends on: T40
  - Done when: os passos acima têm resultado registrado no PR.

### Fase 9 · Polish

- [ ] T43 [P] [AC-8] Registrar a 0.2.0 em `packages/auth/CHANGELOG.md` com os três pacotes novos e a lista dos seis — `packages/auth/CHANGELOG.md`
  - Depends on: T31 (proposto)
  - Done when: o CHANGELOG tem a entrada 0.2.0 com `actions`, `hooks` e `forms`.

- [ ] T44 [P] [AC-8] Escrever o README de `actions`, `hooks` e `forms` com o uso e o `ui` do consumidor: `authFormsUi` injetado em `AuthFormsProvider`, e `createAuthClient` no caso de `hooks` — `packages/auth/actions/README.md`, `packages/auth/hooks/README.md`, `packages/auth/forms/README.md`
  - Depends on: T14, T18, T25 (proposto)
  - Done when: cada um dos três READMEs mostra o uso com o `ui` do consumidor.

### Order

- Pré-requisito declarado pela entrada: CORE-01 concluída (`schemas` e `config` publicados; api do tc96-mono no core) antes de T33 (release) e de T34 (integração).
- Fase 1: T1 primeiro; T2 depois de T1; T3 depois de T1 e T2.
- Fase 2: T4 primeiro; T5, T6 e T10 a T14 depois de T4; T7, T8 e T9 depois de T5.
- Fase 3: T15 antes do hook que o usa (proposto); T16 depois de T2 e T7; T17 depois de T2 e T8; T18 depois de T2 e T10.
- Fase 4: T19 e T20 depois de T3; T21 depois de T19; T22 depois de T16 e T19 a T21; T23 depois de T22; T24 depois de T17 e T19 a T21; T25 depois de T24.
- Fase 5: T26 e T29 `[P]`, depois das fases anteriores; T27 depois de T26 e T18 (proposto); T28 depois de T27 e T25 (proposto); T30 depois de T26 a T29.
- Fase 6: T31, depois T32, depois T33.
- Fase 7: T34 depois de T33; T35 e T36 depois de T34; T37 e T38 depois de T35 e T36; T39 depois de T37 e T38; T40 depois de T39; T41 depois de T39 (proposto).
- Fase 8: T42 depois de T40.
- Fase 9: T43 e T44 `[P]`, depois das fases anteriores; T43 depois de T31 (proposto); T44 depois de T14, T18 e T25 (proposto).
- Testes com JSX ficam em `.tsx` (T16, T17, T18, T19, T21, T22, T24, e os casos de T23 e T25 no mesmo arquivo): o caminho `.tsx` é (proposto); o padrão `test/*.test.ts` vale para o resto.

### Coverage

| Criterion | Tasks |
| --- | --- |
| AC-1 | T4 a T14 |
| AC-2 | T15, T16, T17, T18 |
| AC-3 | T19 a T25 |
| AC-4 | T26 a T30 |
| AC-5 | T31, T32, T33 |
| AC-6 | T34 a T40 |
| AC-7 | T42 |
| AC-8 | T41, T43, T44 |

