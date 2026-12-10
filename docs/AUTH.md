# Auth

Este documento é a fonte das regras de autenticação: a instância, a sessão, as páginas da web, a sessão do admin, as rotas públicas e o env que o browser vê. O [`AGENTS.md`](../AGENTS.md), seção "Auth", só aponta para cá. O mapa da api continua em `apps/api/AGENTS.md`.

## Sumário

1. [Instância e tabelas](#1-instância-e-tabelas)
2. [Sessão e permissão na rota](#2-sessão-e-permissão-na-rota)
3. [Páginas da web](#3-páginas-da-web)
4. [Sessão do admin](#4-sessão-do-admin)
5. [Rotas públicas e o inventário](#5-rotas-públicas-e-o-inventário)
6. [Formulário que não é auth](#6-formulário-que-não-é-auth)
7. [Env do client](#7-env-do-client)

---

## 1. Instância e tabelas

`createAuth(db, { schema, secret, baseURL, trustedOrigins })` de `@tc96/auth-config` monta o Better Auth no adapter do drizzle. A raiz de composição da api (`apps/api/src/index.ts`) chama essa função com `schema` (`import * as schema from '@tc96/database/schemas'`) e com as chaves de `authEnv` (`BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `WEB_URL`), que `apps/api/src/env.ts` espalha no `createEnv`.

O usuário é a linha de `users` (`usePlural`, `generateId: 'serial'`). As tabelas `sessions`, `accounts`, `verifications`, `organizations`, `members` e `invitations` são tabelas drizzle comuns em `@tc96/database/src/schemas/auth.ts`. O plugin de organização está ligado, sem teams. Personalizar uma tabela é editá-la ali e rodar `db:generate`. Não se usa `npx auth generate` nem `auth migrate`. O Better Auth devolve ids como string. Converta com `Number()`.

## 2. Sessão e permissão na rota

A api serve o Better Auth em `/api/auth/*` com `authPlugin(auth)` de `@tc96/auth-api`, em `app.ts` e em cada módulo que tem rota protegida. Uma rota entra na sessão com `{ auth: true }`. Sem sessão, responde 401 em Problem Details. Uma rota entra numa permissão com `{ permission: { resource, action } }`. Além do 401, responde 403 em Problem Details, com `reason` legível por máquina, quando a sessão não tem organização ativa ou quando o papel nela não tem a ação. O `resolve` acrescenta `organizationId`, a organização ativa como número, e toda query da rota filtra por ele. As rotas de users pedem `user:<action>`.

Os papéis `owner`, `admin` e `member`, e o que cada um pode fazer, moram só em `@tc96/auth-schemas/access`. O `createAuth` transforma isso no controle de acesso do Better Auth, com `creatorRole: 'owner'` e `allowUserToCreateOrganization: true`. Uma sessão nova ativa a organização mais antiga do usuário em que o papel administra algo. Se nenhuma administra, ativa a mais antiga (`createdAt`, depois `id`). `packages/auth/schemas/test/access-single-source.test.ts` falha se um papel aparece escrito no código (um literal entre aspas, ou uma chave de objeto, com comentários removidos) em qualquer outro `src/**`, fora da allowlist com um motivo.

`users` é identidade entre tenants. A permissão é o papel na organização ativa, e as rotas de users alcançam só os membros dela. `@tc96/users` recebe `organizationId`. Um usuário de fora responde 404, nunca 403. `DELETE /users/:id` tira a participação, nunca o usuário, e recusa o último owner e o próprio chamador (409). `PATCH /users/:id` muda só o nome. Um corpo com `email` responde 422 (lacuna L3b de AUTHZ-01), porque a linha é compartilhada por toda organização do usuário. Só a própria pessoa troca o e-mail, pelo `changeEmail` verificado do Better Auth (ligado pela #71). Quem não tem organização recebe 403 em `/users`. O admin mostra o `reason` como página.

## 3. Páginas da web

`apps/web/src/features/auth` renderiza os blocos `Login6`, `Signup6`, `ForgotPassword6` e `ResetPassword6` de `@tc96/ui/blocks/auth/*` em `/sign-in`, `/sign-up`, `/forgot-password` e `/reset-password`. Os quatro foram instalados com `@tc96/cli` (`components.json` na raiz). `/forgot-password` passa `labels` neutros, então a confirmação não diz se a conta existe.

Cada página valida os valores do bloco com `@tc96/auth-schemas/validators` (`lib/auth-field-errors.ts`) e chama as ações sem framework de `@tc96/auth-actions` (`signInWithEmail`, `signUpWithEmail`, `requestPasswordReset`, `resetPassword`) em `lib/auth-client.ts`, o `createAuthClient` de `@tc96/auth-hooks`. Validação, mensagens e ações vêm da família de auth, não do app.

Nenhuma página de auth lê nem escreve `?redirect=`. Sign-in e sign-up renderizam `SessionCheck` enquanto `useRedirectSignedIn(authClient, adminHome)` é verdadeiro, e só esse hook sai para a home do admin (`lib/admin-home.ts`), quando o store da sessão vê a sessão nova. A página não navega no sucesso, então há uma navegação só (#93). Um sign-up que precisa de verificação de e-mail mostra `CheckEmail` e não navega. `/reset-password` lê `?token=` num efeito e tira o token da barra de endereço. Toda página de auth manda `no-referrer` (`layouts/auth-layout.astro`, fixado por `test/web-hygiene.test.ts`). Nenhuma página renderiza um formulário no HTML do build, então um submit antes da hidratação não vira um `GET` nativo com a senha na URL. `src/env.ts` é o único arquivo de `src/**` que lê `import.meta.env.PUBLIC_*`. `test/env-boundary.test.ts` falha em qualquer outro.

## 4. Sessão do admin

O admin adota a sessão em `src/features/auth`. Toda rota privada fica em `routes/_authed/`. O layout `_authed/route.tsx` lê a sessão no `beforeLoad` (a server function `getSessionFn`, `fetchSessionUser` no `GET /me` da api com o cookie do visitante) e passa o resultado a `requireSession`, que redireciona para `loginUrl(WEB_URL)` sem usuário. A página pedida não viaja na URL. `getSessionFn` guarda essa página no cookie do próprio admin, com o nome obrigatório `RETURN_TO_COOKIE_NAME` (cada projeto escolhe o seu; `template:init` não o renomeia). O cookie é `HttpOnly`, `SameSite=Lax`, dez minutos (`features/auth/lib/return-to.ts`). A home do admin (`routes/_authed/index.tsx`) lê o cookie uma vez por `takeReturnToFn` (`safeRedirect` de novo, e o cookie sai) e volta para lá.

Onde ficam uma página privada, uma server function e uma chamada à api está em [`docs/ARCHITECTURE.md`](ARCHITECTURE.md), seções 7.3 e 7.4. `createApiClient` encaminha o cookie do visitante. O sign-out é a server function `signOutFn`, que encerra a sessão na api com os headers do visitante (`signOutOnApi`, por `proxyAuthRequest`), repassa o `Set-Cookie` limpo e então `redirectTo(signInUrl)`. O admin não tem rota `/api/auth/*`, e o CORS da api admite só a web. A página guardada fica absoluta no `ADMIN_URL` configurado, nunca no `Host` do pedido.

## 5. Rotas públicas e o inventário

Toda rota da api exige sessão (`{ auth: true }` ou uma `permission`), fora da lista pública. `apps/api/test/route-inventory.test.ts` falha para uma rota nova que não declara sessão nem permissão, até ela entrar nessa lista com um motivo. A lista do teste é `ALL /api/auth/*`, `GET /health`, `GET /openapi`, `GET /openapi/json` e o preflight de CORS. A macro responde 401 antes de validar body, query e params, e depois do parse: um body malformado ainda responde 400. Em subdomínios, `AUTH_COOKIE_DOMAIN` (o domínio pai) compartilha o cookie de sessão com o admin, e `ADMIN_URL` coloca o admin nos `trustedOrigins` do Better Auth (`authOptionsFrom` em `apps/api/src/auth-options.ts`).

## 6. Formulário que não é auth

Um formulário que não é auth segue `/form-example` (`apps/web/src/features/form-example`). Um schema Zod num arquivo com nome de domínio, o tipo dos valores com `z.infer`, TanStack Form validando por esse schema (Standard Schema) no formulário e em cada campo, e os componentes de `@tc96/ui` importados pelo app.

## 7. Env do client

`@tc96/auth-schemas/env` guarda `authClientEnv` (`PUBLIC_API_URL`, `PUBLIC_ADMIN_URL`, só URLs http ou https). É o env que um app client expõe ao browser, validado pela web em `src/env.ts`. Nenhum client declara `@tc96/auth-config`. A web declara `zod`, o runtime dos validadores que os formulários importam.
