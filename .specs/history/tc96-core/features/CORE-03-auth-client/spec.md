---
feature: core-auth-client
id: CORE-03
status: Draft
roadmap: .specs/ROADMAP.md (fase 1)
depends: CORE-01
adr: ADR-0001, ADR-0003
---

# CORE-03 · Família auth do tc96-core, lado cliente: actions, hooks, forms e a adoção pela web do tc96-mono

> **Nota de 2026-11-14 (CORE-04, onda 4):** esta spec descreve o que a CORE-03 entregou em 2026-11-07; a CORE-04 mudou três coisas, corrigidas nos trechos abaixo com a marca "(CORE-04)". (1) `@tc96/core-auth-actions` tem duas entradas: `.` (browser) com os dez valores `AUTH_ERROR_MESSAGES`, `EMAIL_TAKEN_CODE`, `authErrorMessage`, `authFeedback`, `loginUrl`, `redirectTo`, `signInWithEmail`, `signOut`, `signOutThroughProxy` e `signUpWithEmail`, e `./server` (server) com `proxyAuthRequest`, `fetchSessionUser` e `loginUrl` (o mesmo código, uma cópia em cada bundle). (2) Cada entrada compila para a sua plataforma: `actions` `.`, `hooks` e `forms` com `--target browser` (`forms` mantém `NODE_ENV=production`), `actions` `./server` com `--target node`. (3) As fronteiras não são mais o `boundaries.test.ts` da pasta de scripts: são `@tc96/boundaries` (`packages/tooling/boundaries`), que lê o manifesto `tc96` de cada `package.json` (ADR-0006), e o `entries.test.ts` de cada pacote é uma chamada de `checkEntries` de `@tc96/package-checks`. A fachada do lado servidor, citada como `@tc96/core` na época, chama-se `@tc96/core-server` (ADR-0005).

Legenda dos rótulos: **Fato** = lido no código, com `repo/caminho:linha` relativo a `/home/gabs/www/c/gabriel-melo/tc96/`; **Proposta** = decisão do planejador de 2026-11-07, sob delegação do dono, depois do reforço do dono ("o componente que é core de auth são formulários, não shell; separe responsabilidade em pacotes: hooks, configs, api, actions/fn/handler, schemas; essa responsabilidade é do tc96-core"), escrita como decidida até o dono responder; **Lacuna** = `[GAP: ... — decides: quem]`. Tudo o que está em "Fornece" é Proposta. Esta feature fecha, junto com a CORE-01, o done do dono: tc96-mono autenticando por e-mail com o core de ponta a ponta (formulário do core → api do core).

### Resumo

Esta feature adiciona ao tc96-core o lado cliente da família auth em três pacotes: `@tc96/core-auth-actions` (funções sem framework e handlers de servidor), `@tc96/core-auth-hooks` (hooks React e criação do cliente Better Auth) e `@tc96/core-auth-forms` (`SignInForm` e `SignUpForm` com a UI do consumidor injetada por provider). A web do tc96-mono passa a montar esses formulários no lugar da feature local `features/auth`, e a família sobe junta para a release `core-auth-v0.2.0`.

### Objetivos e não objetivos

- **Objetivos:**
  1. `@tc96/core-auth-actions`: entrar e criar conta por e-mail sobre o cliente Better Auth, mensagens de erro e feedback, redirecionamento, e os handlers de servidor que o lemind já provou (proxy de `/api/auth/*`, leitura da sessão por `/me`, URL de login).
  2. `@tc96/core-auth-hooks`: formulários de entrar e criar conta em TanStack Form, sessão e redirecionamento de quem já entrou, e a criação do cliente (`createAuthClient` de `better-auth/react`) num lugar só.
  3. `@tc96/core-auth-forms`: `SignInForm` e `SignUpForm`, com a UI do consumidor injetada por um provider, rótulos pt-BR por padrão e os mesmos atributos de acessibilidade e autocomplete de hoje.
  4. A web do tc96-mono troca `features/auth/{components,hooks,lib/validators,lib/feedback}` pelos pacotes; a página, o layout e o `PasswordField` continuam no consumidor.
  5. Release `core-auth-v0.2.0` da família (seis pacotes) e a UAT de e-mail de ponta a ponta.
- **Não objetivos:**
  - Página, layout e links (`Page`, `TextLink`, `auth-layout.astro`, `ToastProvider`): shell e UI do consumidor; nunca entram no core.
  - `PasswordField` (input com olho): elemento de UI genérico; vai para o tc96-ui (issue/pattern `password-field`, fase 4); até lá o consumidor passa o seu por `ui.PasswordInput`.
  - O fluxo `features/signup` do tc96-mono (endereço, progresso): é produto, não core.
  - Sessão no admin do tc96-mono (rota de proxy, `requireUser`, logout): os handlers entram em `actions` porque são genéricos e já provados no lemind, mas a adoção no admin fica para a fase que o dono escolher.
  - Stories no Storybook: o tc96-core não tem Storybook; os testes de componente rodam em `bun test` com DOM.
  - i18n das mensagens: pt-BR por padrão, `labels` parcial nos formulários; outra língua entra por opção quando um consumidor pedir.

### Consome

| Item | De quem | Onde está definido |
| --- | --- | --- |
| Validadores e tipos de credencial (`SignInInput`, `SignUpInput`, `validateEmail`, `validateName`, `validateRequiredPassword`, `validatePassword`) via `@tc96/core-auth-schemas` (`./validators`) | CORE-01 | `.specs/features/CORE-01-auth/spec.md` (seção Fornece); origem das regras hoje em `tc96-mono/apps/web/src/features/auth/lib/validators.ts:7-26` |
| Tipo `AuthSession` e `authClientEnv` via `@tc96/core-auth-config` | CORE-01 | `.specs/features/CORE-01-auth/spec.md` (seção Fornece); origem do tipo em `tc96-mono/packages/core/auth/src/auth.ts:37` |
| `/api/auth/*` e `GET /me` já servidos pelo core (api do tc96-mono sobre o core) | CORE-01 | `tc96-mono/apps/api/src/utils/auth/index.ts:13-23`, `tc96-mono/apps/api/src/modules/me/index.ts:17-20` |
| Better Auth 1.7.14 (`better-auth/client`, `better-auth/react`) | npm (`better-auth`) | `tc96-mono/apps/web/package.json:20`; uso em `tc96-mono/apps/web/src/features/auth/lib/auth-client.ts:1,7` |
| React 19.3.1 | npm (`react`, `react-dom`) | `tc96-mono/apps/web/package.json:18-19` |
| `@tanstack/react-form` 1.33.5 | npm | `tc96-mono/apps/web/package.json:9`; uso em `tc96-mono/apps/web/src/features/auth/hooks/use-sign-in-form.ts:1` |
| Componentes COSS do consumidor (`@tc96/ui/field`, `/form`, `/input`, `/button`, `/toast`), por injeção em `AuthFormsProvider`, nunca por import | consumidor (tc96-mono) | `tc96-mono/packages/ui/package.json:6-13` (exports `./*` → `./src/components/*.tsx`); pacote privado, nunca publicado (`:24-28` peers) |
| happy-dom e Testing Library (`@testing-library/react`, `@testing-library/user-event`) para os testes de componente e hook | npm | Proposta de dev dependencies em "Fornece"; registro por skill `bun-test-build` (versões: ver lacunas) |
| `proxyAuthRequest`, `fetchSessionUser`, `signOutThroughProxy`, `loginUrl` e `useRedirectSignedIn` (origem do código) | lemind-mono | `lemind-mono/apps/admin/src/features/auth/api/auth-proxy.ts:7-26`; `lemind-mono/apps/admin/src/features/auth/api/get-session.ts:8-13`; `lemind-mono/apps/admin/src/features/auth/api/logout.ts:5-9`; `lemind-mono/apps/admin/src/features/auth/guards.ts:5-9`; `lemind-mono/apps/web/src/features/auth/hooks/use-redirect-signed-in.ts:6-12` |

### Fornece

#### 1. Camadas da família e mapeamento FSD (lado cliente)

Referência: skill `fsd-build` e `docs/fsd/rules.md` (ids `FSD-*`), `docs/fsd/references/auth-and-api.md`. A web do tc96-mono é Feature-Based (`features/` + `components/`, sem `pages/`, `entities/` ou `widgets/` FSD); o FSD não é adotado como layout do consumidor, é a referência de como as responsabilidades se dividem, em que direção importam e como expõem API pública. No consumidor valem as regras `REACT-ARCH-*` (skill `react-structure`).

- **Shape:** mapeamento do lado cliente (as linhas `schemas`, `config` e `api` são da CORE-01):

  | Pacote do core | Segmento / camada FSD de referência | Por quê |
  | --- | --- | --- |
  | `actions` | `features/auth/api` (`signInWithEmail`, `signOut`) e `features/register/api` (`signUpWithEmail`); `features/*/lib` (mensagens, `authFeedback`, `redirectTo`); `shared/auth` (`fetchSessionUser`, `proxyAuthRequest`, `loginUrl`) | o FSD separa entrar (`features/auth`) de criar conta (`features/register`); no core os dois vivem no mesmo pacote, em arquivos nomeados pelo caso de uso |
  | `hooks` | `features/auth/model` e `features/register/model` (estado do formulário, validação, erro); `shared/auth` (`useSession`, `useRedirectSignedIn`, `createAuthClient`) | "form state, validation and error handling is a user action" (`auth-and-api.md`) |
  | `forms` | `features/auth/ui` (`SignInForm`) e `features/register/ui` (`SignUpForm`) | a UI da ação do usuário; o diálogo/página genérica fica em `shared/ui` do consumidor |

  Regras adotadas, com o id do FSD:

  | Regra | Id | Conteúdo |
  | --- | --- | --- |
  | Direção só para baixo | `FSD-IMP-01` | `forms (ui) → hooks (model) → actions (api/lib) → schemas (shared)` e `api → config → schemas (shared)`; `schemas` não importa nenhum pacote da família; barrado pelo runner de fronteiras do tc96-core (ADR-0004 e ADR-0006: `@tc96/boundaries`, CORE-04; a região de `bunfig.toml [lint]` para o `bun lint` é gerada por ele) |
  | Só pela API pública | `FSD-API-01`, `FSD-API-03` | cada pacote expõe um `index.ts` por entrada e um `exports` fechado no `package.json`; `schemas` tem uma entrada por segmento (`./tables`, `./validators`), como `shared` tem uma API por segmento (`FSD-API-02`); ninguém importa arquivo interno |
  | Arquivo nomeado pelo domínio | `FSD-NAME-01` | nunca `types.ts`, `utils.ts`, `helpers.ts`; `actions/src/{sign-in-with-email,sign-up-with-email,sign-out,auth-messages,auth-feedback,redirect-to,login-url,proxy-auth-request,fetch-session-user}.ts`; `hooks/src/{auth-client,use-sign-in-form,use-sign-up-form,use-session,use-redirect-signed-in}.ts`; `forms/src/{auth-forms-provider,auth-forms-ui,sign-in-form,sign-up-form,submit-button,auth-form-labels}.tsx` |
  | Sem camada vazia nem widgets | `FSD-LAYER-01`, `FSD-LAYER-02` | o pacote é o segmento; não se cria `src/ui/` dentro de `forms` nem pasta vazia "para depois" |
  | Nenhuma entidade `user` para auth | `FSD-ENT-01` | a família não cria modelo de usuário; `GET /me` e o contrato `users` continuam do consumidor |
  | Cruzamento por composição a partir da página | `FSD-IMP-02` (estratégia C: slots e render props) | é a injeção de UI dos formulários (`AuthFormsProvider` com os componentes COSS do consumidor) e os callbacks `onSuccess`/`onError` |
  | Extração só quando merecida | `FSD-PLACE-01` | na web do tc96-mono, `lib/auth-client.ts` e o objeto `ui` ficam em `features/auth` enquanto só a web os usa; sobem para um `shared/auth` do consumidor quando um segundo app (o admin) os consumir |

- **Invariants:**
  - nenhum pacote da família importa um pacote acima na cadeia `forms → hooks → actions → schemas`, e `schemas` não importa pacote da família;
  - `forms` não importa nenhum componente de UI;
  - nenhum import atravessa a API pública de outro pacote (só `exports` declarados);
  - nenhum arquivo dos pacotes se chama `types.ts`, `utils.ts` ou `helpers.ts`, e nenhum pacote tem pasta vazia;
  - a família não define modelo de usuário.
- **Errors:** violação de direção ou de import interno falha o runner de fronteiras do tc96-core (`@tc96/boundaries`, que lê o manifesto `tc96`; CORE-04) e o `entries.test.ts` do pacote (ADR-0004); o probe `fsd_probes.py` do skill `fsd-review` roda sobre os arquivos dos pacotes (nomes, imports internos); o consumidor Feature-Based é revisado por `react-structure`. A mensagem do lint não está especificada na entrada.

#### 2. `@tc96/core-auth-actions` (`packages/auth/actions`)

- **Shape:**
  - `package.json`: `exports` `"."` (browser) e, desde a CORE-04, `"./server"` (server), com `tc96.platform` `{ ".": "browser", "./server": "server" }` e um `bun build` por entrada; `peerDependencies`: nenhuma (decidido em 2026-11-07 no review do pacote: nada em `src`, no bundle ou nos `.d.ts` referencia `better-auth`; `AuthClient` é estrutural e a prova de que o cliente do Better Auth o satisfaz vive em `test/auth-client.test.ts` via devDependency); `dependencies`: `@tc96/core-auth-schemas: workspace:*` (tipos `SignInInput`, `SignUpInput`); nada de React. Dev: `better-auth 1.7.14`, `typescript`, `@types/bun`, `@tc96/config`.
  - Tipos:
    ```ts
    // AuthClient = o mínimo que as ações usam do cliente:
    // ReturnType<typeof createAuthClient> de `better-auth/client`, reduzido a
    // signIn.email, signUp.email, signOut, getSession
    type AuthClient
    type AuthErrorLike = { code?: string | null; message?: string | null }
    type AuthResult = { ok: true } | { ok: false; code?: string; message: string; field?: 'email' }
    type AuthFeedbackToast = { title; description; type: 'error' | 'success' }
    ```
  - Mensagens (de `tc96-mono/apps/web/src/features/auth/lib/feedback.ts:13-27`): `AUTH_ERROR_MESSAGES` (os seis códigos `INVALID_EMAIL`, `INVALID_PASSWORD`, `PASSWORD_TOO_SHORT`, `PASSWORD_TOO_LONG`, `USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL`, `INVALID_EMAIL_OR_PASSWORD`, com os textos pt-BR de `feedback.ts:13-20`, movidos sem alteração; por exemplo "Este e-mail já está cadastrado. Tente entrar." e "E-mail ou senha incorretos."); `EMAIL_TAKEN_CODE = 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL'`; `authErrorMessage(error, fallback)` = `(code && MESSAGES[code]) || error.message || fallback`.
  - `authFeedback = { signIn: { failure(description), success }, signUp: { failure(description), success } }` com os títulos e descrições atuais (`feedback.ts:33-50`): `signIn.failure` → título "Falha ao entrar"; `signIn.success` → `{ title: 'Bem-vindo de volta', description: 'Sessão iniciada com sucesso.' }`; `signUp.failure` → título "Falha ao criar conta"; `signUp.success` → `{ title: 'Conta criada', description: 'Sua conta foi criada com sucesso.' }`.
  - Ações de cliente:
    - `signInWithEmail(client: AuthClient, input: SignInInput): Promise<AuthResult>`: trim no e-mail; em erro `{ ok: false, code, message: authErrorMessage(error, 'Não foi possível autenticar.') }`.
    - `signUpWithEmail(client: AuthClient, input: SignUpInput): Promise<AuthResult>`: trim em nome e e-mail; fallback `'Não foi possível criar a conta.'`; `field: 'email'` quando `code === EMAIL_TAKEN_CODE`.
    - `signOut(client: AuthClient): Promise<AuthResult>`.
  - Navegação: `redirectTo(url: string)` (`window.location.assign`); `loginUrl(webUrl, { returnTo?, path = '/sign-in' })` (de `lemind-mono/apps/admin/src/features/auth/guards.ts:5-9`: `new URL('/login', webUrl)` + `?redirect=returnTo`; o caminho é opção com default `'/sign-in'`, porque o tc96-mono usa `/sign-in`).
  - Handlers de servidor (de `lemind-mono/apps/admin/src/features/auth/api/`); desde a CORE-04, `proxyAuthRequest`, `fetchSessionUser` e `loginUrl` saem pela entrada `./server`, e `signOutThroughProxy` fica em `.`, porque roda no navegador:
    - `proxyAuthRequest(request, apiUrl)`: porte endurecido de `auth-proxy.ts:7-26` (review de 2026-11-07): `apiUrl` é uma origem (esquema e host, sem caminho; com caminho é recusado), o destino é montado a partir dessa origem com `pathname` e `search` do pedido e recusado se a origem mudar (um caminho iniciado por `//` seria resolvido como URL relativa a protocolo); tira `host`, `content-length` e os hop-by-hop da RFC 9110 §7.6.1 (`connection`, `keep-alive`, `proxy-authenticate`, `proxy-authorization`, `te`, `trailer`, `transfer-encoding`, `upgrade`), encaminha método e corpo com `redirect: 'manual'`, devolve a resposta sem `transfer-encoding`, `keep-alive`, `connection`, `content-encoding`/`content-length`.
    - `fetchSessionUser<TUser>(apiUrl, cookie, { path = '/me', fetch = globalThis.fetch })` → `TUser | null`.
    - `signOutThroughProxy(proxyBase = '/api/auth', fetch)`: `POST ${proxyBase}/sign-out`, de `logout.ts:5-9`, sem o redirect, que é do consumidor.
- **Invariants:**
  - nenhuma ação lança por erro de credencial: devolve `AuthResult` com `ok: false`;
  - `signUpWithEmail` marca `field: 'email'` só para e-mail já cadastrado (`code === EMAIL_TAKEN_CODE`);
  - `redirectTo` é a única função do pacote que toca `window`;
  - `proxyAuthRequest` nunca repassa `host`, `content-length` nem os hop-by-hop da RFC 9110 §7.6.1, nunca devolve `content-encoding`, `content-length`, `transfer-encoding`, `keep-alive` ou `connection`, nunca segue redirect (`redirect: 'manual'`) e nunca encaminha para uma origem diferente de `apiUrl`;
  - `fetchSessionUser` só devolve `null` em 401;
  - o pacote não importa React.
- **Errors:**
  - credencial inválida, e-mail já cadastrado e demais falhas do Better Auth: `AuthResult` com `ok: false`, `message` mapeada por `authErrorMessage` (não lança);
  - `fetchSessionUser` com `!ok` de status diferente de 401: lança `Error` com o status;
  - `signOutThroughProxy` com `!ok`: lança;
  - falha de rede da api em `proxyAuthRequest`: o erro do `fetch` propaga (lança); a rota do consumidor decide o status, como a rota do lemind.
- **Testes** (`bun test`, sem rede, com cliente e `fetch` falsos): os 5 de `tc96-mono/apps/web/test/auth-feedback.test.ts` (movidos); `signInWithEmail` trim e mapeamento; `signUpWithEmail` com `field: 'email'`; `proxyAuthRequest` com `Request` real e `fetch` falso (headers removidos, método e corpo preservados, `redirect: 'manual'`); `fetchSessionUser` 200/401/500; `loginUrl` com e sem `returnTo`.

#### 3. `@tc96/core-auth-hooks` (`packages/auth/hooks`)

- **Shape:**
  - `package.json`: `exports` `"."`; `peerDependencies`: `react ^19`, `@tanstack/react-form ^1.33.5`, `better-auth ^1.7.14`; `dependencies`: `@tc96/core-auth-actions`, `@tc96/core-auth-schemas` (`workspace:*`). Dev: `react`/`react-dom 19.3.1`, `@types/react 19.3.0`, `@tanstack/react-form 1.33.5`, `better-auth 1.7.14`, `happy-dom`, `@testing-library/react`, `@testing-library/user-event`, `typescript`, `@types/bun`, `@tc96/config`.
  - `createAuthClient(options: { baseURL: string })` reexportado de `better-auth/react`, com `AuthReactClient = ReturnType<typeof createAuthClient>` (satisfaz `AuthClient` de `actions`).
  - `useSignInForm({ client, onSuccess, onError }): SignInFormApi`:
    ```ts
    useForm({
      defaultValues: { email: '', password: '' },
      validationLogic: revalidateLogic(),
      onSubmit: async ({ value }) => {
        const result = await signInWithEmail(client, value)
        if (!result.ok) return onError?.(result)
        onSuccess?.()
      },
    })
    ```
    (de `use-sign-in-form.ts:8-21`, sem o toast e sem o redirect, que são do consumidor via callbacks; `SignInFormApi = ReturnType<typeof useSignInForm>`).
  - `useSignUpForm({ client, onSuccess, onError }): SignUpFormApi`: idem com `{ name: '', email: '', password: '' }` e, quando `result.field === 'email'`, `form.setFieldMeta('email', (meta) => ({ ...meta, errorMap: { ...meta.errorMap, onSubmit: result.message } }))` (de `use-sign-up-form.ts:19-21`).
  - `useSession(client)` → `client.useSession()`.
  - `useRedirectSignedIn(client, url): boolean` (de `lemind-mono/apps/web/src/features/auth/hooks/use-redirect-signed-in.ts:6-12`, com a URL por parâmetro; hoje `useEffect` → `redirectToAdmin()` quando há `data`, devolve `isPending || Boolean(data)`).
- **Invariants:**
  - o hook nunca mostra toast nem navega: só chama `onSuccess`/`onError` (a exceção é `useRedirectSignedIn`, cujo propósito é redirecionar por `redirectTo`);
  - os valores chegam à ação como foram digitados (o trim é da ação);
  - `revalidateLogic()` é a lógica de validação: o erro aparece depois do primeiro submit e revalida ao mudar;
  - e-mail já cadastrado grava o erro em `errorMap.onSubmit` do campo `email`.
- **Errors:** falha de credencial chega a `onError` como o `AuthResult` com `ok: false`; e-mail já cadastrado chega a `onError` e fica no campo `email`; os hooks não lançam por erro de credencial (herdado de `actions`).
- **Testes:** `@testing-library/react` sobre `happy-dom` (registrado em `bunfig.toml` `[test] preload`), com cliente falso: submit chama a ação e `onSuccess`; erro chama `onError` com o `AuthResult`; e-mail já cadastrado grava o erro no campo; `useRedirectSignedIn` chama `redirectTo` quando há sessão.

#### 4. `@tc96/core-auth-forms` (`packages/auth/forms`)

- **Shape:**
  - `package.json`: `exports` `"."`; `peerDependencies`: `react ^19`, `@tanstack/react-form ^1.33.5`; `dependencies`: `@tc96/core-auth-hooks`, `@tc96/core-auth-actions`, `@tc96/core-auth-schemas`. Dev: como `hooks`.
  - Contrato de UI, com os nomes e props que os formulários do tc96-mono usam hoje dos componentes COSS (`tc96-mono/apps/web/src/features/auth/components/sign-in-form.tsx:1-3`, `submit-button.tsx:1`, `password-field.tsx`):
    ```ts
    export type AuthFormsUi = {
      Form: ComponentType<{ className?: string; noValidate?: boolean; onSubmit: FormEventHandler; children: ReactNode }>
      Field: ComponentType<{ invalid?: boolean; name?: string; children: ReactNode }>
      FieldLabel: ComponentType<{ children: ReactNode }>
      FieldError: ComponentType<{ match?: boolean; children: ReactNode }>
      Input: ComponentType<InputHTMLAttributes<HTMLInputElement>>
      Button: ComponentType<{ type?: 'submit' | 'button'; loading?: boolean; children: ReactNode }>
      PasswordInput?: ComponentType<InputHTMLAttributes<HTMLInputElement>>   // sem ele, `Input` com `type="password"`
      notify?: (toast: AuthFeedbackToast) => void                            // sem ele, nenhum toast
    }
    export function AuthFormsProvider({ ui, children }: { ui: AuthFormsUi; children: ReactNode })
    export function useAuthFormsUi(): AuthFormsUi   // fora do provider lança Error('useAuthFormsUi: wrap the form in <AuthFormsProvider ui={...}>')
    ```
  - `SignInForm({ client, onSuccess, onError?, labels? })` e `SignUpForm({ client, onSuccess, onError?, labels? })`: a mesma árvore de `sign-in-form.tsx:13-56` e `sign-up-form.tsx:13-74`:
    - `Form className="flex flex-col gap-5" noValidate`;
    - `form.Field` com `validators={{ onDynamic }}` usando `validateEmail`, `validateName`, `validateRequiredPassword`, `validatePassword` de `schemas/validators`;
    - `Field invalid name`, `FieldLabel`, `Input`/`PasswordInput` com `autoComplete` (`email`, `name`, `current-password`, `new-password`), `inputMode="email"`, `type`, `placeholder`, `value`, `onBlur`, `onChange`;
    - `FieldError match` com o primeiro erro;
    - `SubmitButton` interno = `form.Subscribe(isSubmitting)` → `<div className="grid"><Button loading type="submit">{label}</Button></div>` (`submit-button.tsx:12-20`).
    - Em erro: `ui.notify?.(authFeedback.signIn.failure(result.message))` e `onError?.(result)`; em sucesso: `ui.notify?.(authFeedback.signIn.success)` e `onSuccess()`. Idem para `signUp`.
  - `AuthFormLabels` (parcial, mesclado sobre os defaults pt-BR, como os `labels` dos templates do tc96-parttens):

    | Chave | Default |
    | --- | --- |
    | `email` | `Email` |
    | `emailPlaceholder` | `voce@empresa.com` |
    | `password` | `Senha` |
    | `passwordPlaceholder` | `Sua senha` |
    | `newPasswordPlaceholder` | `Crie uma senha` |
    | `name` | `Nome` |
    | `namePlaceholder` | `Seu nome` |
    | `signIn` | `Entrar` |
    | `signUp` | `Criar conta` |

- **Invariants:**
  - o formulário não importa nenhum componente de UI: tudo vem do provider;
  - sem provider, renderizar lança;
  - os atributos de acessibilidade e autocomplete de hoje são preservados (`autoComplete`, `inputMode="email"`, `type`, `Field invalid`, `FieldLabel`, `FieldError match`);
  - `labels` parcial nunca apaga um default;
  - o formulário não conhece a URL de destino (o consumidor decide em `onSuccess`);
  - sem `ui.PasswordInput`, o campo de senha é `Input` com `type="password"`;
  - sem `ui.notify`, nenhum toast.
- **Errors:** `useAuthFormsUi` (e portanto `SignInForm`/`SignUpForm`) lança fora de `AuthFormsProvider`, com mensagem que nomeia `AuthFormsProvider`; senha errada → `notify` de falha e `onError` com o `AuthResult`; e-mail já cadastrado → erro no campo `email` mais `notify` de falha. O texto exato da mensagem de lançamento não está na entrada (ver lacunas).
- **Testes** (`@testing-library/react` + `happy-dom`, `ui` falsa com elementos nativos, cliente falso): renderiza rótulos e placeholders default e sobrescritos; `type="email"`, `autoComplete`, `inputMode` corretos; submit com e-mail e senha chama o cliente com o e-mail trimado e `onSuccess`; senha errada mostra `notify` de falha e `onError`; e-mail já cadastrado mostra o erro no campo `email`; sem provider lança com a mensagem; sem `PasswordInput` o campo é `Input type="password"`.

#### 5. Release `core-auth-v0.2.0` e setup de teste com DOM

- **Shape:**
  - **Fato medido em 2026-11-07 (Fase 4):** `bun build` emite `react/jsx-dev-runtime` quando `NODE_ENV` não é `production`, e o React de produção define `jsxDEV` como `undefined`, então o bundle quebraria no consumidor; o script `build` do `forms` força `NODE_ENV=production bun build ...`, e o `pack.test.ts` exige `react/jsx-runtime` e a ausência de `jsxDEV` no `dist/`. Vale para qualquer pacote da família com JSX.
  - **Versão (decidido em 2026-11-07):** como nada foi publicado, os seis pacotes continuam em `0.1.0` em lockstep e a primeira release (`core-auth-v0.1.0`) publica os seis de uma vez; a tag `core-auth-v0.2.0` desta seção só existiria se o lado servidor já estivesse no npm.
  - Os barrels de `actions`, `hooks` e `forms` seguem a regra da família: `export * from './<arquivo>'`, nunca re-export nomeado (com `sideEffects: false`, o `bun build` 1.3.14 emite bundle inválido; Fato de 2026-11-07, ver CORE-01 item 5), com o guard de bundle e a lista pública fixa no teste de entradas de cada pacote.
  - Os seis pacotes da família sobem juntos para `0.2.0` (lockstep): `schemas`, `config` e `api` sem mudança de API; `actions`, `hooks`, `forms` novos.
  - `publish.yml` publica na ordem `schemas`, `config`, `api`, `actions`, `hooks`, `forms`.
  - `packages/auth/CHANGELOG.md` registra a 0.2.0.
  - `bunfig.toml` próprio em `packages/auth/hooks` e em `packages/auth/forms`, com `[test] preload = ["./test/dom.ts"]` registrando `happy-dom` (`GlobalRegistrator`); o `bunfig.toml` da raiz não tem `[test]`, porque o Bun lê o `bunfig.toml` do diretório de onde `bun test` roda e `bun run --filter` roda cada pacote no seu diretório (confirmado no setup de 2026-11-07). `happy-dom`, `@testing-library/react` e `@testing-library/user-event` entram no catalog da raiz pinados na versão estável do dia da instalação, conforme a skill `bun-test-build`.
  - Artefatos de cada novo pacote: só `dist/`, `package.json`, `README.md`; `exports` `.` (e `./server` em `actions`, CORE-04); peers conforme os itens 2 a 4.
- **Invariants:**
  - os seis pacotes têm a versão `0.2.0` na release `core-auth-v0.2.0`;
  - a ordem de publicação respeita a direção de dependência do item 1;
  - `bun pm pack` de `actions`, `hooks` e `forms` contém só `dist/`, `package.json` e `README.md`;
  - os testes sem DOM (`schemas`, `config`, `api`, `actions`) não dependem de `happy-dom`.
- **Errors:** sem erro de consumidor; a falha da release (versão já publicada, tag diferente da versão) segue o gate do `publish.yml`, que a entrada não detalha para o tc96-core.

#### 6. Integração na web do tc96-mono

- **Shape:** o que muda em `@tc96/web` (`tc96-mono/apps/web`):
  - Dependências: `@tc96/core-auth-forms@0.2.0`, `@tc96/core-auth-hooks@0.2.0`, `@tc96/core-auth-actions@0.2.0`; `better-auth` e `@tanstack/react-form` continuam (peers explícitos); `bun.lock` atualizado.
  - `apps/web/src/features/auth/lib/auth-client.ts` → `createAuthClient({ baseURL: import.meta.env.PUBLIC_API_URL })` de `@tc96/core-auth-hooks`.
  - Novo `apps/web/src/features/auth/lib/auth-forms-ui.ts`:
    ```ts
    export const authFormsUi: AuthFormsUi = {
      Form, Field, FieldLabel, FieldError, Input, Button,
      PasswordInput: PasswordField,
      notify: (toast) => toastManager.add(toast),
    }
    ```
    com `Form` de `@tc96/ui/form`, `Field*` de `@tc96/ui/field`, `Input` de `@tc96/ui/input`, `Button` de `@tc96/ui/button`, `toastManager` de `@tc96/ui/toast`, `PasswordField` de `../../../components/password-field`.
  - `pages/sign-in-page.tsx` → `<ToastProvider><Page>...<Page.Body><AuthFormsProvider ui={authFormsUi}><SignInForm client={authClient} onSuccess={() => redirectTo(import.meta.env.PUBLIC_ADMIN_URL)} /></AuthFormsProvider></Page.Body>...`; `sign-up-page.tsx` idem com `SignUpForm`. `redirectTo` vem de `@tc96/core-auth-actions`; `lib/redirect.ts` é removido.
  - **Removidos:** `components/sign-in-form.tsx`, `components/sign-up-form.tsx`, `components/submit-button.tsx`, `hooks/use-sign-in-form.ts`, `hooks/use-sign-up-form.ts`, `lib/validators.ts`, `lib/feedback.ts`, `test/auth-feedback.test.ts` (os testes vivem em `actions`).
  - **Ficam:** `index.ts`, `pages/*`, `lib/auth-client.ts`, `lib/auth-forms-ui.ts`; `components/password-field.tsx`, `page.tsx`, `text-link.tsx` e `layouts/auth-layout.astro` ficam como estão.
  - Docs: `tc96-mono/AGENTS.md:3` lista os seis pacotes; o parágrafo Auth diz que a web monta `SignInForm`/`SignUpForm` do core com a UI do `@tc96/ui` injetada por `AuthFormsProvider` e que validação, mensagens e ações vêm do core; `README.md` ajusta a contagem de testes.
  - Prova de compilação: `bun run check` verde (o `test` da web pode ficar sem testes); `build:web` prova a compilação e o SSR do Astro com os formulários.
- **UAT (e-mail, de ponta a ponta), registrada no PR:**
  1. `docker compose up -d db`, copiar os `.env.example`, `bun run db:migrate`, `bun run dev`.
  2. Em `http://localhost:3000/sign-up`, criar conta (nome, e-mail, senha ≥ 8); sair.
  3. Entrar em `http://localhost:3000/sign-in`; o navegador vai para `http://localhost:4000`.
  4. No console, `fetch('http://localhost:3001/me', { credentials: 'include' }).then(r => r.json())` devolve o usuário.
  5. Senha errada mostra o toast "Falha ao entrar / E-mail ou senha incorretos." e não cria sessão.
  6. E-mail já cadastrado no sign-up mostra o erro no campo e o toast "Falha ao criar conta".
- **Invariants:**
  - `apps/web/src/features/auth` fica só com `index.ts`, `pages/*`, `lib/auth-client.ts` e `lib/auth-forms-ui.ts`;
  - nenhum formulário, hook, validador ou feedback de auth permanece local na web;
  - a página, o layout, o `PasswordField`, `Page` e `TextLink` não entram no core;
  - o destino do redirect de sucesso é decidido na página (`onSuccess`), não no core.
- **Errors:** o que o usuário vê: senha errada → toast de falha, sem sessão; e-mail já cadastrado → erro no campo `email` e toast "Falha ao criar conta"; `SignInForm`/`SignUpForm` fora de `AuthFormsProvider` → lança (a página sempre os monta dentro dele).

### Critérios de aceitação

- AC-1 (actions testadas): `@tc96/core-auth-actions` passa em `bun test` sem rede: mensagens e `authFeedback` (os 5 testes movidos da web), `signInWithEmail`/`signUpWithEmail` (trim, mapeamento de código, `field: 'email'` só para e-mail já cadastrado, nunca lançam por credencial), `proxyAuthRequest` (headers hop-by-hop removidos, método e corpo preservados, `redirect: 'manual'`, sem `content-encoding`/`content-length` na resposta), `fetchSessionUser` (200 → usuário, 401 → `null`, outro → lança com o status), `loginUrl` com e sem `returnTo`.
- AC-2 (hooks testados): `@tc96/core-auth-hooks` passa em `bun test` sobre `happy-dom` com cliente falso: `useSignInForm` e `useSignUpForm` chamam a ação no submit e depois `onSuccess`, ou `onError` com o `AuthResult`; e-mail já cadastrado grava o erro no campo `email`; `useRedirectSignedIn` chama `redirectTo` quando há sessão; nenhum hook mostra toast nem navega por conta própria.
- AC-3 (forms testados): `@tc96/core-auth-forms` passa em `bun test` sobre `happy-dom` com `ui` falsa e cliente falso: rótulos e placeholders default e sobrescritos por `labels`; `type`, `autoComplete`, `inputMode` como na web de hoje; submit chama o cliente com o e-mail trimado e `onSuccess`; senha errada chama `notify` de falha e `onError`; e-mail já cadastrado mostra o erro no campo; sem provider lança com mensagem que nomeia `AuthFormsProvider`; sem `PasswordInput` o campo de senha é `Input type="password"`.
- AC-4 (artefatos e camadas): `bun run build` e `bun pm pack` dos três pacotes seguem a regra da família (só `dist/`, `package.json`, `README.md`; `exports` `.`, e `./server` em `actions` desde a CORE-04; peers: `actions` nenhum; `hooks` `react`, `@tanstack/react-form`, `better-auth`; `forms` `react`, `@tanstack/react-form`); o runner de fronteiras do tc96-core (`@tc96/boundaries`, CORE-04) prova `forms → hooks → actions → schemas` e que `forms` não importa nenhum componente de UI.
- AC-5 (release 0.2.0): a GitHub release `core-auth-v0.2.0` publica os seis pacotes em `0.2.0` com provenance; `npm view @tc96/core-auth-forms version` responde `0.2.0`.
- AC-6 (web do consumidor): no tc96-mono, `apps/web/src/features/auth` fica só com `index.ts`, `pages/*`, `lib/auth-client.ts` e `lib/auth-forms-ui.ts`; os formulários, hooks, validadores e feedback locais deixam de existir; `SignInPage` e `SignUpPage` montam `SignInForm`/`SignUpForm` do core dentro de `AuthFormsProvider` com a UI do `@tc96/ui`; `bun run check` e `bun run build:web` passam.
- AC-7 (e-mail de ponta a ponta): com `bun run dev` e Postgres migrado, uma pessoa cria conta e entra por e-mail pelos formulários do core na web (`:3000`), é levada ao admin (`:4000`) e `GET /me` com o cookie responde o usuário; senha errada mostra o toast de falha e não cria sessão; e-mail já cadastrado mostra o erro no campo. Passos e resultado registrados no PR.
- AC-8 (documentação): `tc96-mono/AGENTS.md` e `README.md` citam os seis pacotes e descrevem a injeção de UI; `packages/auth/CHANGELOG.md` registra a 0.2.0; os READMEs de `actions`, `hooks` e `forms` mostram o uso com o `ui` do consumidor.

### O que já existe

- Web: `@tanstack/react-form 1.33.5`, `better-auth 1.7.14` (cliente), `@tc96/ui` e `@tc96/utils` (workspace), `@base-ui/react 1.8.0`, `react`/`react-dom 19.3.1` — `tc96-mono/apps/web/package.json:9`, `:20`, `:14-15`, `:8`, `:18-19`
- `sign-in-form.tsx` importa `Field, FieldError, FieldLabel` de `@tc96/ui/field`, `Form` de `@tc96/ui/form`, `Input` de `@tc96/ui/input` e `PasswordField` de `../../../components/password-field`; árvore do formulário com `Form className="flex flex-col gap-5" noValidate`, campos `email` e `password`, `SubmitButton label="Entrar"` — `tc96-mono/apps/web/src/features/auth/components/sign-in-form.tsx:1-4`, `:13-20`, `:22-37`, `:39-54`, `:56`
- `sign-up-form.tsx`: campos `name` (`validateName`, `autoComplete="name"`, "Seu nome"), `email`, `password` (`validatePassword`, `autoComplete="new-password"`, "Crie uma senha") e `SubmitButton label="Criar conta"` — `tc96-mono/apps/web/src/features/auth/components/sign-up-form.tsx:22-37`, `:39-55`, `:57-71`, `:73`
- `SubmitButton`: `Button` de `@tc96/ui/button`; `form.Subscribe selector={isSubmitting}` → `<div className="grid"><Button loading={isSubmitting} type="submit">` — `tc96-mono/apps/web/src/features/auth/components/submit-button.tsx:1`, `:12-20`
- `use-sign-in-form.ts`: `useForm` com `revalidateLogic()`, `authClient.signIn.email({ email: value.email.trim(), password })`, toast e `redirectToAdmin()` embutidos; `SignInFormApi` — `tc96-mono/apps/web/src/features/auth/hooks/use-sign-in-form.ts:1`, `:2`, `:8-21`, `:12`, `:13-18`, `:23`
- `use-sign-up-form.ts`: `authClient.signUp.email({ name: trim, email: trim, password })`; em `EMAIL_TAKEN_CODE` grava `errorMap.onSubmit` do campo `email` por `form.setFieldMeta`; `SignUpFormApi` — `tc96-mono/apps/web/src/features/auth/hooks/use-sign-up-form.ts:8-28`, `:12-16`, `:19-22`, `:25-26`, `:33`
- Validadores: `EMAIL_FORMAT`, `MIN_PASSWORD_LENGTH = 8`, `MAX_PASSWORD_LENGTH = 128`, `validateEmailFormat`, `validateName`, `validateRequiredPassword`, `validatePassword` — `tc96-mono/apps/web/src/features/auth/lib/validators.ts:1`, `:4-5`, `:7-26`
- Feedback: `AuthErrorLike`, `AuthFeedbackToast`, `MESSAGES` por código, `EMAIL_TAKEN_CODE`, `authErrorMessage`, `authFeedback` — `tc96-mono/apps/web/src/features/auth/lib/feedback.ts:1-10`, `:13-20`, `:22`, `:24-27`, `:33-50`
- `redirectToAdmin()` = `window.location.assign(import.meta.env.PUBLIC_ADMIN_URL)` — `tc96-mono/apps/web/src/features/auth/lib/redirect.ts:1-3`
- `createAuthClient({ baseURL: import.meta.env.PUBLIC_API_URL })` de `better-auth/react` — `tc96-mono/apps/web/src/features/auth/lib/auth-client.ts:1,7`
- Páginas: `SignInPage` e `SignUpPage` dentro de `ToastProvider`, `Page` e `TextLink`; `index.ts` exporta só as duas páginas; `sign-in.astro`/`sign-up.astro` montam com `client:load` dentro de `AuthLayout` — `tc96-mono/apps/web/src/features/auth/pages/sign-in-page.tsx:1-4`, `:8-20`; `sign-up-page.tsx:6-22`; `tc96-mono/apps/web/src/features/auth/index.ts:1-2`; `tc96-mono/apps/web/src/pages/sign-up.astro:6-8`; `tc96-mono/apps/web/src/layouts/auth-layout.astro:13-38`
- `PasswordField` é elemento de UI genérico (não sabe nada de auth): `InputGroupInput` com olho, `Button` `aria-pressed` `aria-controls` — `tc96-mono/apps/web/src/components/password-field.tsx:1-3`, `:12-35`
- `Page` (layout de página) e `TextLink` (cva) são layout/UI, não auth — `tc96-mono/apps/web/src/components/page.tsx:38-42`; `tc96-mono/apps/web/src/components/text-link.tsx:22-24`
- `ImportMetaEnv { PUBLIC_API_URL; PUBLIC_ADMIN_URL }` — `tc96-mono/apps/web/src/env.d.ts:3-6`
- `test/auth-feedback.test.ts`: 5 testes de `authErrorMessage` e `authFeedback` — `tc96-mono/apps/web/test/auth-feedback.test.ts`
- `@tc96/ui`: exports `./*` → `./src/components/*.tsx`, `./hooks/*`, `./lib/*`, `./styles/*`; peers `react ^19`, `react-dom ^19`, `@base-ui/react 1.8.0`; pacote de workspace privado (COSS copiado), nunca publicado — `tc96-mono/packages/ui/package.json:6-13`, `:24-28`
- `features/signup` é fluxo de cadastro do produto (endereço, progresso), separado de `features/auth` — `tc96-mono/apps/web/src/features/signup/`
- O admin do tc96-mono não tem feature de auth: `@tanstack/react-router 1.170.46`, `@tanstack/react-start 1.169.4`; `createApiClient` server-only — `tc96-mono/apps/admin/package.json:16-17`; `tc96-mono/apps/admin/src/features/users/api/api-client.ts:13`
- Handlers do admin do lemind: `proxyAuthRequest` (`HOP_BY_HOP = ['host', 'connection', 'content-length']`, `redirect: 'manual'`, resposta sem `content-encoding`/`content-length`) — `lemind-mono/apps/admin/src/features/auth/api/auth-proxy.ts:1`, `:7-26`
- `getSessionUser(cookie)` via `GET /me`: 401 → `null`, outro erro → throw — `lemind-mono/apps/admin/src/features/auth/api/get-session.ts:5`, `:8-13`
- `logout()`: `fetch('/api/auth/sign-out', { method: 'POST' })`, lança em `!ok`, depois redireciona para o login — `lemind-mono/apps/admin/src/features/auth/api/logout.ts:5-9`
- `loginUrl(webUrl, returnTo?)` → `new URL('/login', webUrl)` + `?redirect=`; `requireUser` — `lemind-mono/apps/admin/src/features/auth/guards.ts:5-9`, `:12-18`
- Rota `/api/auth/$` do admin com GET/POST → `proxyAuthRequest(request, process.env.API_URL)` — `lemind-mono/apps/admin/src/routes/api/auth/$.ts:4-9`
- `useRedirectSignedIn(): boolean` do lemind web usa `authClient.useSession()` e redireciona quando há `data` — `lemind-mono/apps/web/src/features/auth/hooks/use-redirect-signed-in.ts:6-12`
- API do tc96-mono: `authPlugin(auth)` serve `/api/auth/*`; `GET /me` com `auth: true` — `tc96-mono/apps/api/src/utils/auth/index.ts:13-23`; `tc96-mono/apps/api/src/modules/me/index.ts:17-20`
- Env de exemplo: `PUBLIC_API_URL=http://localhost:3001`, `PUBLIC_ADMIN_URL=http://localhost:4000` — `tc96-mono/apps/web/.env.example`; `tc96-mono/apps/api/.env.example`
- `tc96-mono/AGENTS.md:3` lista os pacotes atuais; `tc96-mono/README.md:98` traz a contagem de testes — `tc96-mono/AGENTS.md:3`; `tc96-mono/README.md:98`

### Decisões de fronteira

- Formulários são core, com a UI do consumidor injetada por `AuthFormsProvider`; o core nunca importa componente de UI — o dono decidiu que formulários são core, não ui, e o consumidor é dono do fonte COSS e do tema (ADR-0003; ADR-0003 ainda aguarda aprovação do dono, ver lacunas).
- A família vive no tc96-core em pacotes separados por responsabilidade (`schemas`, `config`, `api`, `actions`, `hooks`, `forms`) — reforço do dono de 2026-11-07; esta feature depende do ADR-0001 e da CORE-01 (a fronteira é o ADR-0003; o ADR-0001 cobre só a distribuição como dependência npm).
- `PasswordField` fica fora de `forms` e vai para o tc96-ui; `forms` só aceita um `PasswordInput` injetado — é elemento de UI genérico (ADR-0003).
- Toast e redirect saem dos hooks: o consumidor decide por callbacks (`onSuccess`/`onError`) e por `ui.notify` — prende o hook ao toast do COSS e à URL do admin se ficar dentro (ADR-0003).
- Os handlers do admin do lemind (`proxyAuthRequest`, `fetchSessionUser`, `signOutThroughProxy`) entram em `actions` — são genéricos, pequenos e provados; a adoção no admin do tc96-mono não copia código de novo.
- `loginUrl` recebe o caminho como opção com default `'/sign-in'` — o tc96-mono usa `/sign-in`; o lemind usa `/login`.
- A família sobe em lockstep (`0.2.0`, seis pacotes, ordem `schemas`, `config`, `api`, `actions`, `hooks`, `forms`) — um número de versão só para o consumidor.
- Os testes de componente rodam em `bun test` com `happy-dom` e Testing Library, não em Storybook — o tc96-core não tem Storybook.
- O FSD é referência de camadas, não layout do consumidor — a web do tc96-mono é Feature-Based; direção e API pública seguem as regras `FSD-*` do item 1.
- Na web, `lib/auth-client.ts` e o objeto `ui` ficam em `features/auth` até um segundo app os consumir — `FSD-PLACE-01`.

### Alternativas pesadas

| Alternativa | Por que perdeu |
| --- | --- |
| Formulários como fonte copiada pelo CLI do tc96-ui (pattern `auth-forms`) | O dono decidiu que formulários são core, não ui; uma cópia editável volta a divergir; a lógica (validação, mensagens, ações) ficaria duplicada entre a cópia e o core. (ADR-0003) |
| Formulários importando um `@tc96/ui` publicado | Não existe: o consumidor é dono do fonte COSS e do tema (`tc96-mono/packages/ui` é privado); a injeção por provider usa os componentes do consumidor sem conhecer o nome do pacote. |
| Formulários renderizando Base UI direto com classes próprias | Duplicaria os componentes COSS e ignoraria o tema do consumidor; contra o princípio "UI é do consumidor". |
| `PasswordField` dentro de `forms` | É um elemento de UI genérico (input com olho); pertence ao tc96-ui; `forms` só aceita um `PasswordInput` injetado. |
| Toast e redirect dentro dos hooks (como hoje na web) | Prende o hook ao toast do COSS e à URL do admin; callbacks e `ui.notify` deixam o consumidor decidir. |
| Handlers do admin (`proxyAuthRequest`, `fetchSessionUser`) fora do core | São genéricos, pequenos e já provados no lemind; entram em `actions` para a adoção do admin não copiar código de novo. |

### Transversais

- **Segurança e privacidade:** o cliente do navegador chama a api com cookie (`credentials`), como hoje; `proxyAuthRequest` remove hop-by-hop e não segue redirects; nenhuma mensagem de erro revela se o e-mail existe além do que o Better Auth já responde.
- **Acessibilidade:** rótulos por `FieldLabel`, erro por `FieldError`, `invalid` no `Field`, `autoComplete` e `inputMode` preservados; o botão de senha com `aria-pressed`/`aria-controls` fica no `PasswordInput` do consumidor.
- **Migração e rollout:** a web muda só de importações e de uma página; rollback = voltar a versão da família e restaurar os arquivos removidos do git.

### Lacunas abertas

- [GAP: `password-field` como elemento do tc96-ui: issue no tc96-parttens agora ou fase 4? — decides: dono]
- [GAP: stories dos formulários (Storybook do tc96-ui consumindo `@tc96/core-auth-forms`) — decides: dono]
- [GAP: adoção dos handlers no admin do tc96-mono (proxy, `requireUser`, logout): fase 3 ou 5? — decides: dono]
- [GAP: mensagens e rótulos só em pt-BR por padrão; i18n por opção quando um consumidor pedir — decides: dono]

### Fora deste arquivo

| Pertence a | O quê |
| --- | --- |
| a lista de tarefas (`doc-tasks`) | ordem dos passos, arquivos, comandos de build |
| o PRD ou a feature (`doc-prd`, `doc-feature`) | por que a feature existe |
| um ADR (`doc-adr`) | ADR-0003 (formulários são core com UI injetada) e as decisões que valem além desta feature |
