# 0003. Auth é uma família de seis pacotes por responsabilidade; formulários são core com a UI do consumidor injetada; o shell fica no tc96-ui

- **Status:** Accepted (dono, na conversa de 2026-11-07)
- **Refinada por:** ADR-0007 (a família vira código-fonte do template; o argumento dos peers por pacote deixa de valer).
- **Date:** 2026-11-07
- **Origin:** `.specs/features/CORE-01-auth/spec.md` e `.specs/features/CORE-03-auth-client/spec.md`
- **Supersedes:** none

## Context

Decidido em 2026-11-07 pelo planejador, sob delegação do dono, a partir do reforço do dono: "o componente que é core de auth são formulários, não shell; separe responsabilidade em pacotes: hooks, configs, api, actions/fn/handler, schemas; essa responsabilidade é do tc96-core".

Hoje o auth do tc96-mono está espalhado por três lugares e dois apps. As tabelas e o `createAuth` ficam em `packages/core/auth` e `packages/infra/database` (`tc96-mono/packages/core/auth/src/auth.ts:25-33`). O plugin Elysia fica em `apps/api/src/utils/auth/index.ts:13-23`. Na web, os formulários, hooks, validadores, mensagens e redirect ficam em `apps/web/src/features/auth/` (`components/sign-in-form.tsx:13-56`, `hooks/use-sign-in-form.ts:8-21`, `lib/validators.ts:7-26`, `lib/feedback.ts:13-50`, `lib/redirect.ts:1-3`). O lemind repete tudo isso e acrescenta os handlers do admin (`lemind-mono/apps/admin/src/features/auth/api/auth-proxy.ts:7-26`, `get-session.ts:8-13`, `guards.ts:5-18`).

Os formulários importam os componentes COSS do consumidor (`@tc96/ui/field`, `/form`, `/input`, `/button`, `/toast`). Esses componentes são fonte privada do consumidor (`tc96-mono/packages/ui/package.json:1-13`), nunca um pacote publicado. O tc96-parttens entrega shells (`AppShell1..4`) e patterns como fonte copiada e sem regra de negócio (`tc96-parttens/packages/templates/AGENTS.md`).

Um pacote npm declara `peerDependencies` para o pacote inteiro, não por entrada. Um `@tc96/core-auth` único com subpaths faria o `database` do consumidor carregar `react` e `elysia` como peers. O dono fixou a fronteira: shell é UI (tc96-ui); formulário de auth é domínio (tc96-core).

Este ADR refina o ADR-0001 quanto ao nome dos pacotes: `@tc96/core-auth-<responsabilidade>` no lugar de um único `@tc96/core-auth`. O ADR-0002 expõe as tabelas como fábrica em `@tc96/core-auth/schema`; este ADR as põe no pacote `schemas`. A fábrica `authSchema({ users })` do ADR-0002 continua, agora em `@tc96/core-auth-schemas/tables`: este ADR só a move para a família.

## Decision

Vamos dividir o auth em uma família de seis pacotes em `tc96-core/packages/auth/<responsabilidade>`, publicados como `@tc96/core-auth-<responsabilidade>` e versionados em lockstep (uma versão, tag `core-auth-vX.Y.Z`):

- `schemas`: tabelas drizzle em `./tables` e validadores zod em `./validators`;
- `config`: `createAuth` e os shapes de env do servidor e do cliente;
- `api`: plugin Elysia, com o handler `/api/auth/*` e a macro `auth` que responde 401;
- `actions`: funções sem framework (entrar, criar conta, sair, mensagens e feedback, redirect) e os handlers de servidor `proxyAuthRequest`, `fetchSessionUser` e `loginUrl`;
- `hooks`: React, com `createAuthClient`, `useSignInForm`, `useSignUpForm`, `useSession` e `useRedirectSignedIn`;
- `forms`: `SignInForm`, `SignUpForm` e `AuthFormsProvider`.

A direção é `forms → hooks → actions → schemas` e `api → config → schemas`, barrada por lint.

Os formulários são core: carregam a árvore de campos, a validação, as mensagens, o autocomplete e a acessibilidade. Recebem os componentes de UI do consumidor (`Form`, `Field`, `FieldLabel`, `FieldError`, `Input`, `Button`, `PasswordInput?`, `notify?`) por um provider tipado (`AuthFormsUi`), e nunca importam um pacote de UI. O shell fica no tc96-ui. Página, layout, links, toast provider e o elemento `PasswordField` ficam no consumidor ou no tc96-ui. O `PasswordField` fica no consumidor, passado como `ui.PasswordInput`, até o tc96-ui publicar o elemento `password-field` (fase 4).

**Axis that decided it:** boundary

### Mapeamento para o FSD v2.1

O FSD v2.1 é a referência de como as responsabilidades se dividem, em que direção importam e como expõem a API pública. A família mapeia para os segmentos do FSD assim:

| Pacote do core | Segmento / camada FSD de referência | Por quê |
| --- | --- | --- |
| `schemas` (`./tables`, `./validators`) | `shared/api` (tipos de transporte, DTOs e o modelo de persistência) | infraestrutura sem regra de produto (`FSD-SHARED-01`); validação de DTO é permitida em shared |
| `config` (`createAuth`, `authEnv`, `authClientEnv`) | `shared/auth` (sessão e sua plumbing) | "credential storage, authentication-session plumbing and the API-client helpers are infrastructure" (`auth-and-api.md`) |
| `api` (plugin Elysia) | `shared/api` do servidor (transporte HTTP) | idem; nenhuma regra de produto |
| `actions` | `features/auth/api` (`signInWithEmail`, `signOut`) e `features/register/api` (`signUpWithEmail`); `features/*/lib` (mensagens, `authFeedback`, `redirectTo`); `shared/auth` (`fetchSessionUser`, `proxyAuthRequest`, `loginUrl`) | o FSD separa entrar (`features/auth`) de criar conta (`features/register`); no core os dois vivem no mesmo pacote, em arquivos nomeados pelo caso de uso |
| `hooks` | `features/auth/model` e `features/register/model` (estado do formulário, validação, erro); `shared/auth` (`useSession`, `useRedirectSignedIn`, `createAuthClient`) | "form state, validation and error handling is a user action" (`auth-and-api.md`) |
| `forms` | `features/auth/ui` (`SignInForm`) e `features/register/ui` (`SignUpForm`) | a UI da ação do usuário; o diálogo ou página genérica fica em `shared/ui` do consumidor |

A web do tc96-mono é Feature-Based (`features/` e `components/`, sem `pages/`, `entities/` ou `widgets/`), então o FSD não é adotado como layout do consumidor. No consumidor valem as regras `REACT-ARCH-*` (skill `react-structure`).

Regras adotadas, com o id do FSD:

- **Direção só para baixo** (`FSD-IMP-01`): `forms (ui) → hooks (model) → actions (api/lib) → schemas (shared)` e `api → config → schemas (shared)`. `schemas` não importa nenhum pacote da família. Barrado pelo lint do tc96-core (`no-restricted-imports` por pasta em `vite.config.ts`).
- **Só pela API pública** (`FSD-API-01`, `FSD-API-03`): cada pacote expõe um `index.ts` por entrada e um `exports` fechado no `package.json`. `schemas` tem uma entrada por segmento (`./tables`, `./validators`), como `shared` tem uma API por segmento (`FSD-API-02`). Ninguém importa arquivo interno.
- **Arquivo nomeado pelo domínio** (`FSD-NAME-01`): nunca `types.ts`, `utils.ts` ou `helpers.ts`. Exemplos: `schemas/src/tables/{auth-columns,auth-tables}.ts`, `schemas/src/validators/credentials.ts`; `actions/src/{sign-in-with-email,sign-up-with-email,sign-out,auth-messages,auth-feedback,redirect-to,login-url,proxy-auth-request,fetch-session-user}.ts`; `hooks/src/{auth-client,use-sign-in-form,use-sign-up-form,use-session,use-redirect-signed-in}.ts`; `forms/src/{auth-forms-provider,auth-forms-ui,sign-in-form,sign-up-form,submit-button,auth-form-labels}.tsx`.
- **Sem camada vazia** (`FSD-LAYER-01`, `FSD-LAYER-02`): o pacote é o segmento. Não se cria `src/ui/` dentro de `forms` nem pasta vazia "para depois".
- **Nenhuma entidade `user` para auth** (`FSD-ENT-01`): a família não cria modelo de usuário. `GET /me` e o contrato `users` continuam do consumidor.
- **Cruzamento por composição a partir da página** (`FSD-IMP-02`, estratégia C: slots e render props): é a injeção de UI dos formulários (`AuthFormsProvider` com os componentes COSS do consumidor) e os callbacks `onSuccess` e `onError`.
- **Extração só quando merecida** (`FSD-PLACE-01`): na web do tc96-mono, `lib/auth-client.ts` e o objeto `ui` ficam em `features/auth` enquanto só a web os usa. Sobem para um `shared/auth` do consumidor quando um segundo app (o admin) os consumir. No consumidor, o `lib/ui.ts` se chama `auth-forms-ui.ts` (`FSD-NAME-01`).

## Alternatives

| Alternative | Why it was discarded |
| --- | --- |
| (a) um pacote `@tc96/core-auth` com subpaths | Peers são por pacote: o `database` puxaria `react` e `elysia`. A direção entre responsabilidades também não fica verificável. |
| (b) formulários como fonte copiada pelo CLI do tc96-ui | O dono definiu formulário como core. A cópia volta a divergir, e a lógica ficaria duplicada entre a cópia e o core. |
| (c) formulários importando um `@tc96/ui` publicado | O consumidor é dono do fonte COSS e do tema, e não há pacote publicado. |
| (d) formulários renderizando Base UI direto, com classes próprias | Duplica o COSS e ignora o tema. |
| (e) versão independente por pacote | Os pacotes se importam, e a matriz de compatibilidade custa mais que um lockstep. |

## Consequences

- **Gains:** o `features/auth` do consumidor vira só fiação (cliente, objeto `ui`, página). Validação, mensagens, ações, hooks e plugin da api têm um dono. Cada pacote tem os peers certos, e o `database` do consumidor fica livre de React. O lemind adota pedaço a pedaço.
- **Costs:** seis pacotes para construir, testar e publicar em lockstep; toda release da família publica seis tarballs. O contrato `AuthFormsUi` segue os nomes e props dos componentes COSS, então uma mudança no COSS pede uma versão. Testes de componente e hook exigem DOM (`happy-dom` e Testing Library) no tc96-core. O `PasswordField` precisa de um lar no tc96-ui.
- **Verifiable invariants:**
  1. `schemas/tables` importa só `drizzle-orm`, `schemas/validators` só `zod`, e `forms` nenhum pacote de UI. Tipo: static (`test/entries.test.ts` e lint `no-restricted-imports`).
  2. A direção `forms → hooks → actions → schemas` e `api → config → schemas`. Tipo: static (lint do `vite.config.ts` do tc96-core, rodado por `bun run lint`).
  3. Os seis pacotes compartilham uma versão. Tipo: unit (`scripts/release.test.ts`); e na CI, `publish.yml` confere a tag contra cada `package.json`.
  4. O consumidor não tem cópia de hooks, validadores, feedback nem do plugin. Tipo: integration (passo `no-copy` do consumer check).
  5. `SignInForm` renderiza e submete com uma `ui` falsa de elementos nativos. Tipo: component (`@testing-library/react` sobre `happy-dom`, com `bun test`).
  6. A api do consumidor autentica por e-mail só com `config` e `api`. Tipo: integration (`apps/api/test/auth.test.ts` do tc96-mono, no consumer check).
  7. Os arquivos dos pacotes passam no probe `fsd_probes.py` do skill `fsd-review`, para nomes e imports internos. Tipo: static.

