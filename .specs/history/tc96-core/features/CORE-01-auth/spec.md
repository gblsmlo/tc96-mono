---
feature: core-auth-server
id: CORE-01
status: Draft
roadmap: .specs/ROADMAP.md (fase 1)
adr: ADR-0001, ADR-0002, ADR-0003
next: CORE-03
---

# CORE-01 · Família auth do tc96-core, lado servidor: `schemas`, `config`, `api` e a adoção pela api e pelo banco do tc96-mono

Legenda dos rótulos: **Fato** = lido no código, citado como `repo/caminho:linha` relativo a `/home/gabs/www/c/gabriel-melo/tc96/`; **Proposta** = decisão do planejador de 2026-11-07, sob delegação do dono (revisão de 2026-11-07 depois do reforço "separe responsabilidade em pacotes: hooks, configs, api, actions/fn/handler, schemas"), escrita como decidida até o dono aprovar ou devolver; **Lacuna** = `[GAP: ... — decides: quem]`, pergunta sem resposta no insumo, nunca preenchida por palpite. Identificadores, código, caminhos e comandos ficam em inglês.

### Resumo

A família auth do tc96-core tem seis pacotes em `tc96-core/packages/auth/<responsabilidade>`, publicados como `@tc96/core-auth-<responsabilidade>` em lockstep (uma versão só, tag `core-auth-vX.Y.Z`). Esta feature (CORE-01) é o lado servidor: entrega `@tc96/core-auth-schemas`, `@tc96/core-auth-config` e `@tc96/core-auth-api`, a fundação do repositório tc96-core (que está vazio) e a adoção desses pacotes pela api e pelo banco do tc96-mono, sem nova migration e sem mudar o comportamento de e-mail + senha. A CORE-03 entrega os três pacotes do lado cliente (`actions`, `hooks`, `forms`) e a adoção pela web; a CORE-02 é o consumer check.

Definição de pronto (do dono): o trabalho está "done" quando o tc96-core tem o auth e o tc96-mono está integrado e autentica pelo método e-mail (e-mail + senha do Better Auth). Isso fecha com **CORE-01 + CORE-03 juntas**; a CORE-01 sozinha entrega o lado servidor e a adoção pela api e pelo banco.

### Objetivos e não objetivos

- **Objetivos:**
  1. `@tc96/core-auth-schemas`: a fábrica de tabelas drizzle (`./tables`) e os validadores zod de e-mail, nome e senha (`./validators`), compartilhados por api e formulários.
  2. `@tc96/core-auth-config`: `createAuth(db, options)` (a instância Better Auth, e-mail + senha, plugin organization) e os shapes de env do servidor e do cliente.
  3. `@tc96/core-auth-api`: o plugin Elysia (`/api/auth/*` e a macro `auth` que responde 401), hoje copiado em cada consumidor.
  4. O tc96-mono troca `packages/core/auth`, `schemas/auth.ts` à mão e `apps/api/src/utils/auth` pelos pacotes; zero migration; `apps/api/test/auth.test.ts` continua provando o e-mail por HTTP.
  5. A fundação do tc96-core (workspaces, config, lint com direção de camadas, CI, release em lockstep) nasce junto.
- **Não objetivos:**
  - O lado cliente (`actions`, `hooks`, `forms`) e a web: CORE-03.
  - Provedores sociais, magic link, 2FA, passkeys: só `emailAndPassword`.
  - A rota `GET /me`: continua no consumidor (`apps/api/src/modules/me`), porque depende do contrato de `users` do produto; só passa a usar a macro do plugin do core.
  - O Problem Details genérico (`apps/api/src/utils/problem`): o plugin traz só o corpo 401 que precisa; o utilitário vira `@tc96/core-http` na fase 3.
  - Sessão no admin do tc96-mono: fora. [GAP: o admin do tc96-mono passa a ler a sessão em qual fase (3 ou 5)? — decides: dono]
  - Adoção pelo lemind: fase 2.
  - Um pacote único com subpaths: descartado (ADR-0003).

### Consome

| Item | De | Onde está definido |
| --- | --- | --- |
| Better Auth 1.7.14: `betterAuth` de `better-auth/minimal`, `drizzleAdapter`, plugin `organization` | npm `better-auth` (pinado igual ao cliente web) | `tc96-mono/packages/core/auth/package.json:14-15`; `tc96-mono/packages/core/auth/src/auth.ts:4`; `tc96-mono/packages/core/auth/src/auth.ts:26-33`; `tc96-mono/apps/web/package.json:20` |
| Opções do plugin organization (`allowUserToCreateOrganization`, `creatorRole`, `membershipLimit`, `schema.member.additionalFields`, `organizationHooks`), repassadas por `AuthOptions.organization` | npm `better-auth` | `lemind-mono/packages/core/auth/src/auth.ts:44-47`; `lemind-mono/packages/core/auth/src/auth.ts:49`; `lemind-mono/packages/core/auth/src/auth.ts:50-56` |
| drizzle-orm 0.45.4 (`drizzle-orm/pg-core`: `pgTable`, colunas, `PgDatabase`, `PgQueryResultHKT`) | npm `drizzle-orm` (peer; uma cópia só por workspace) | `tc96-mono/packages/infra/database/package.json:22-24`; `tc96-mono/bunfig.toml:4`; `tc96-mono/packages/infra/database/src/clients/postgres.ts:9` |
| zod 4.6.7 (validadores e shapes de env) | npm `zod` (peer) | `tc96-mono/packages/infra/database/package.json:22-24`; `tc96-mono/apps/api/src/env.ts:12-14` |
| elysia 1.4.30 (plugin e macro) | npm `elysia` (peer de `api`) | `tc96-mono/apps/api/package.json:23`; `tc96-mono/apps/api/src/utils/auth/index.ts:13-23` |
| Tabela `users` do consumidor (`id` identity, `name`, `email` unique, `emailVerified`, `image`, `timestamps`), base da fábrica | `tc96-mono` (`@tc96/database`) | `tc96-mono/packages/infra/database/src/schemas/users.ts:5-10` |
| Mensagens e limites dos validadores a reproduzir | `tc96-mono` (`@tc96/web`) | `tc96-mono/apps/web/src/features/auth/lib/validators.ts:1`; `tc96-mono/apps/web/src/features/auth/lib/validators.ts:4-5`; `tc96-mono/apps/web/src/features/auth/lib/validators.ts:7-26` |
| Shapes de env a extrair (`BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `WEB_URL`; `PUBLIC_API_URL`, `PUBLIC_ADMIN_URL`) | `tc96-mono` (`@tc96/api`, `@tc96/web`) | `tc96-mono/apps/api/src/env.ts:12-14`; `tc96-mono/apps/web/src/env.d.ts:3-6`; `tc96-mono/apps/web/.env.example` |
| PGlite 0.5.12 e drizzle-kit 0.31.11 (`generate`, `drizzle-kit/api`), para a fixture de migrations, o drift e os testes | npm `@electric-sql/pglite`, `drizzle-kit` (devDependencies) | `tc96-mono/packages/infra/database/package.json:27-31`; `tc96-mono/packages/infra/database/package.json:38`; `tc96-mono/packages/infra/database/package.json:14`; `tc96-mono/packages/infra/database/src/testing.ts:15-17`; `tc96-mono/packages/infra/database/test/drift.test.ts:2`; `tc96-mono/packages/infra/database/test/drift.test.ts:13-20` |
| Colunas, defaults, FKs e nomes de índice das seis tabelas a reproduzir | `tc96-mono` (`@tc96/database`) | `tc96-mono/packages/infra/database/src/schemas/auth.ts` (`:10`, `:19-31`, `:34-50`, `:53-62`, `:70-81`, `:85-101`); `tc96-mono/packages/infra/database/src/schemas/columns.ts` |
| Plugin Elysia e macro `auth` a portar | `tc96-mono` (`@tc96/api`) | `tc96-mono/apps/api/src/utils/auth/index.ts:13-23`; `tc96-mono/apps/api/test/auth.test.ts:38-57` |
| Opção `cookieDomain` e testes de cookie | `lemind-mono` | `lemind-mono/packages/core/auth/src/auth.ts:17`; `lemind-mono/packages/core/auth/src/auth.ts:39`; `lemind-mono/packages/core/auth/test/auth.test.ts:117-134` |
| Padrão do workflow de publicação (`release: published`, checagem de `main`, tag × versão, `npm publish --provenance`), do `scripts/release.ts` e do fluxo humano `npm-release` | `tc96-parttens` | `tc96-parttens/.github/workflows/publish.yml:4`; `tc96-parttens/.github/workflows/publish.yml:47`; `tc96-parttens/.github/workflows/publish.yml:55`; `tc96-parttens/.github/workflows/publish.yml:57`; `tc96-parttens/package.json:46`; `tc96-parttens/.claude/skills/npm-release/SKILL.md:15-17`; `tc96-parttens/.claude/skills/npm-release/SKILL.md:28-68` |
| Lint de direção, CI e `packageManager` a copiar para a fundação | `tc96-mono` | `tc96-mono/vite.config.ts:30`; `tc96-mono/vite.config.ts:38-46`; `tc96-mono/.github/workflows/check.yml:23`; `tc96-mono/.github/workflows/check.yml:29`; `tc96-mono/.github/workflows/check.yml:30`; `tc96-mono/package.json:4` |
| FSD v2.1 como referência de responsabilidades (regras `FSD-*`) | skill `fsd-build`, `docs/fsd/rules.md`, `docs/fsd/references/auth-and-api.md` | citados nas regras do item 1; caminhos como dados no insumo, sem `arquivo:linha` |
| Decisões duradouras | `.specs/adr/` | ADR-0001, ADR-0002, ADR-0003 |

### Fornece

Tudo nesta seção é **Proposta**. Onde o insumo diz "o desenho já decidido na primeira rodada", o shape vem da versão anterior desta spec (um pacote `@tc96/core-auth`), com os nomes de entrada ajustados à família.

#### 1. Camadas da família e mapeamento FSD (ADR-0003)

- **Shape:**
  - Direção das camadas: `forms → hooks → actions → schemas` no cliente; `api → config → schemas` no servidor. Um pacote só importa os de baixo; `schemas` não importa nenhum da família. Em `schemas`, a entrada `./tables` importa só `drizzle-orm`/`drizzle-orm/pg-core`, e `./validators` só `zod`. O teste de fronteiras do tc96-core (`vite.config.ts`, `no-restricted-imports` por pasta) barra a direção errada.
  - Fonte do mapeamento: skill `fsd-build`, `docs/fsd/rules.md` (ids `FSD-*`), `docs/fsd/references/auth-and-api.md`. A web do tc96-mono é Feature-Based (`features/` + `components/`, sem `pages/`, `entities/` ou `widgets/` FSD), então o FSD não é adotado como layout do consumidor: é a referência de como as responsabilidades se dividem, em que direção importam e como expõem API pública. No consumidor valem as regras `REACT-ARCH-*` (skill `react-structure`).
  - Mapeamento (as linhas `actions`, `hooks` e `forms` são entregues pela CORE-03):

    | Pacote do core | Segmento / camada FSD de referência | Por quê |
    | --- | --- | --- |
    | `schemas` (`./tables`, `./validators`) | `shared/api` (tipos de transporte, DTOs e o modelo de persistência) | infraestrutura sem regra de produto (`FSD-SHARED-01`); validação de DTO é permitida em shared |
    | `config` (`createAuth`, `authEnv`, `authClientEnv`) | `shared/auth` (sessão e sua plumbing) | "credential storage, authentication-session plumbing and the API-client helpers are infrastructure" (`auth-and-api.md`) |
    | `api` (plugin Elysia) | `shared/api` do servidor (transporte HTTP) | idem; nenhuma regra de produto |
    | `actions` | `features/auth/api` (`signInWithEmail`, `signOut`) e `features/register/api` (`signUpWithEmail`); `features/*/lib` (mensagens, `authFeedback`, `redirectTo`); `shared/auth` (`fetchSessionUser`, `proxyAuthRequest`, `loginUrl`) | o FSD separa entrar (`features/auth`) de criar conta (`features/register`); no core os dois vivem no mesmo pacote, em arquivos nomeados pelo caso de uso |
    | `hooks` | `features/auth/model` e `features/register/model` (estado do formulário, validação, erro); `shared/auth` (`useSession`, `useRedirectSignedIn`, `createAuthClient`) | "form state, validation and error handling is a user action" (`auth-and-api.md`) |
    | `forms` | `features/auth/ui` (`SignInForm`) e `features/register/ui` (`SignUpForm`) | a UI da ação do usuário; o diálogo/página genérica fica em `shared/ui` do consumidor |

  - Regras que o plano adota:
    - **Direção só para baixo** (`FSD-IMP-01`): `forms (ui) → hooks (model) → actions (api/lib) → schemas (shared)` e `api → config → schemas (shared)`; `schemas` não importa nenhum pacote da família. Barrado pelo teste de fronteiras do tc96-core.
    - **Só pela API pública** (`FSD-API-01`, `FSD-API-03`): cada pacote expõe um `index.ts` por entrada e um `exports` fechado no `package.json`; `schemas` tem uma entrada por segmento (`./tables`, `./validators`), como `shared` tem uma API por segmento (`FSD-API-02`); ninguém importa arquivo interno.
    - **Arquivo nomeado pelo domínio** (`FSD-NAME-01`): nunca `types.ts`, `utils.ts`, `helpers.ts`. Exemplos: `schemas/src/tables/{auth-columns,auth-tables}.ts`, `schemas/src/validators/credentials.ts`; `actions/src/{sign-in-with-email,sign-up-with-email,sign-out,auth-messages,auth-feedback,redirect-to,login-url,proxy-auth-request,fetch-session-user}.ts`; `hooks/src/{auth-client,use-sign-in-form,use-sign-up-form,use-session,use-redirect-signed-in}.ts`; `forms/src/{auth-forms-provider,auth-forms-ui,sign-in-form,sign-up-form,submit-button,auth-form-labels}.tsx`. [GAP: os nomes dos arquivos de `schemas` divergem entre o item 2 (`src/tables/{index,columns,tables}.ts`, `src/validators/index.ts`) e esta regra (`auth-columns`, `auth-tables`, `credentials`); qual vale — decides: dono]
    - **Sem camada vazia nem widgets** (`FSD-LAYER-01`, `FSD-LAYER-02`): o pacote é o segmento; não se cria `src/ui/` dentro de `forms` nem pasta vazia "para depois".
    - **Nenhuma entidade `user` para auth** (`FSD-ENT-01`): a família não cria modelo de usuário; `GET /me` e o contrato `users` continuam do consumidor.
    - **Cruzamento resolvido por composição a partir da página** (`FSD-IMP-02`, estratégia C: slots e render props): é a injeção de UI dos formulários (`AuthFormsProvider` com os componentes COSS do consumidor) e os callbacks `onSuccess`/`onError` (CORE-03).
    - **Extração só quando merecida** (`FSD-PLACE-01`): na web do tc96-mono, `lib/auth-client.ts` e o objeto `ui` ficam em `features/auth` enquanto só a web os usa; sobem para um `shared/auth` do consumidor quando um segundo app (o admin) os consumir. No consumidor, o `lib/ui.ts` chama-se `auth-forms-ui.ts` (`FSD-NAME-01`).
  - Verificação: o probe `fsd_probes.py` do skill `fsd-review` roda sobre os arquivos dos pacotes do core (nomes, imports internos); o consumidor Feature-Based é revisado por `react-structure`.
- **Invariantes:**
  - Nenhum arquivo de um pacote da família importa pacote de camada acima; `schemas` não importa nenhum pacote da família; `config` importa só `schemas`; `api` importa só `config` e `schemas`; o teste de fronteiras do tc96-core falha com o import na direção errada (prova do AC-8).
  - `src/tables/**` importa só `drizzle-orm`/`drizzle-orm/pg-core`; `src/validators/**` importa só `zod`.
  - Cada pacote tem um `exports` fechado, com um `index.ts` por entrada; nenhum import de arquivo interno de outro pacote.
  - Nenhum arquivo dos pacotes se chama `types.ts`, `utils.ts` ou `helpers.ts`.
- **Erros:** import na direção errada ou de arquivo interno: o lint (`no-restricted-imports` por pasta) recusa e o `bun run check` fica vermelho; nome proibido de arquivo: reportado pelo probe `fsd_probes.py`.

#### 2. Pacote `@tc96/core-auth-schemas` (`packages/auth/schemas`)

- **Shape:**
  - `package.json`: `name`, `version 0.1.0`, `type: module`, `license: MIT` (como o tc96-parttens), `files: ["dist", "README.md"]`, `sideEffects: false`; `exports`: `"./tables"` → `{ types: ./dist/tables/index.d.ts, default: ./dist/tables/index.js }`, `"./validators"` → `{ types: ./dist/validators/index.d.ts, default: ./dist/validators/index.js }`; sem entrada `"."` (força a escolha da entrada e mantém o `database` do consumidor longe do zod se quiser). `peerDependencies`: `drizzle-orm ^0.45.4`, `zod ^4.6.7`. Dev: `drizzle-orm 0.45.4`, `zod 4.6.7`, `drizzle-kit 0.31.11`, `@electric-sql/pglite 0.5.12`, `typescript 7.0.2`, `@types/bun 1.4.4`, `@tc96/config workspace:*`.
  - Entrada `./tables` (`src/tables/{index,auth-columns,auth-tables}.ts`, nomes pela `FSD-NAME-01`): exatamente o desenho decidido na primeira rodada.

    ```ts
    // Construtores de colunas (blocos): cada um devolve um objeto de colunas para espalhar num pgTable do consumidor.
    export const timestamps        // { createdAt, updatedAt } idêntico a tc96-mono/packages/infra/database/src/schemas/columns.ts
    export const userColumns       // { name, email (unique), emailVerified, image }: o que o Better Auth exige em `users`, sem o `id`
    export const sessionColumns = (users: UsersTable, organizations: OrganizationsTable) => ({ token, expiresAt, ipAddress, userAgent, userId, activeOrganizationId })
    export const accountColumns = (users: UsersTable) => ({ accountId, providerId, userId, accessToken, refreshToken, idToken, accessTokenExpiresAt, refreshTokenExpiresAt, scope, password })
    export const verificationColumns = () => ({ identifier, value, expiresAt })
    export const organizationColumns = () => ({ name, slug (unique), logo, metadata })
    export const memberColumns = (users: UsersTable, organizations: OrganizationsTable) => ({ organizationId, userId, role })
    export const invitationColumns = (users: UsersTable, organizations: OrganizationsTable) => ({ organizationId, email, role, status, expiresAt, inviterId })

    export type UsersTable = PgTable & { id: AnyPgColumn<{ dataType: 'number' }> }   // qualquer tabela com `id` inteiro
    export type OrganizationsTable = idem

    // A fábrica: as seis tabelas padrão, com as colunas, defaults, FKs (`onDelete`), índices e NOMES de índice do tc96-mono
    // (tc96-mono/packages/infra/database/src/schemas/auth.ts), de modo que um consumidor que já tem essas tabelas não gera migration.
    export const authSchema = ({ users }: { users: UsersTable }) => ({ organizations, sessions, accounts, verifications, members, invitations })
    export type AuthSchema = { users: UsersTable } & ReturnType<typeof authSchema>
    ```

    Regras da fábrica: `id: integer().primaryKey().generatedAlwaysAsIdentity()` em toda tabela; `userId`/`organizationId` `integer().notNull().references(..., { onDelete: 'cascade' })`; `sessions.activeOrganizationId` `references(organizations.id, { onDelete: 'set null' })`; `sessions.token` unique; `organizations.slug` unique; `members.role` default `'member'`; `invitations.status` default `'pending'`; `...timestamps` em `sessions`, `accounts`, `verifications`; só `createdAt` em `organizations`, `members`, `invitations`. Índices com os nomes exatos: `sessions_user_id_idx`, `accounts_user_id_idx`, `verifications_identifier_idx`, `members_organization_id_idx`, `members_user_id_idx`, `invitations_organization_id_idx`, `invitations_email_idx`. Os nomes de FK ficam com a convenção do drizzle-kit (`sessions_user_id_users_id_fk` etc.), que deriva dos nomes de tabela e coluna. Um consumidor que precisa de mais colunas monta a tabela à mão com os construtores e passa o objeto no `schema` de `createAuth` (documentado no README; exercitado só na fase 2).
  - Entrada `./validators` (`src/validators/{index,credentials}.ts`, nomes pela `FSD-NAME-01`), zod 4, mensagens pt-BR iguais às de `tc96-mono/apps/web/src/features/auth/lib/validators.ts`:

    ```ts
    export const MIN_PASSWORD_LENGTH = 8   // defaults do Better Auth
    export const MAX_PASSWORD_LENGTH = 128
    export const emailSchema = z.string().trim().regex(EMAIL_FORMAT, 'Informe um e-mail válido.')
    export const nameSchema = z.string().trim().min(1, 'Informe seu nome.')
    export const requiredPasswordSchema = z.string().min(1, 'Informe sua senha.')
    export const passwordSchema = z.string().min(8, 'A senha precisa ter ao menos 8 caracteres.').max(128, 'A senha pode ter no máximo 128 caracteres.')
    export const signInInput = z.object({ email: emailSchema, password: requiredPasswordSchema })
    export const signUpInput = z.object({ name: nameSchema, email: emailSchema, password: passwordSchema })
    export type SignInInput = z.infer<typeof signInInput>; export type SignUpInput = z.infer<typeof signUpInput>
    // Validadores de campo para TanStack Form (devolvem a primeira mensagem ou undefined):
    export const validateEmail = (value: string) => firstIssue(emailSchema, value)
    export const validateName, validateRequiredPassword, validatePassword   // idem
    ```

    `EMAIL_FORMAT = /^[^\s@]+@[^\s@]+\.[^\s@]+$/` (`tc96-mono/apps/web/src/features/auth/lib/validators.ts:1`). Os validadores de campo existem para o TanStack Form, que valida campo a campo; os schemas de objeto existem para quem valida o corpo inteiro (uma rota, um teste).
  - Testes: `test/tables/auth-tables.test.ts` (as chaves e os nomes de índice da fábrica; `drift.test.ts` sobre `test/drizzle` gerado de `test/schema.ts`, fixture `users` idêntica à do tc96-mono); `test/validators.test.ts` (cada mensagem, trim, limites 8/128); `test/entries.test.ts` (estático: `src/tables/**` importa só `drizzle-orm`; `src/validators/**` só `zod`).
- **Invariantes:**
  - `authSchema` devolve exatamente as chaves `organizations`, `sessions`, `accounts`, `verifications`, `members`, `invitations`.
  - `authSchema({ users })` sobre a tabela `users` do tc96-mono produz um schema cujo diff contra o snapshot do tc96-mono é vazio (`generateMigration` de `drizzle-kit/api` → `[]`). Provado pelo `drift.test.ts` do pacote (fixture idêntica) e, no consumidor, pelo `drift.test.ts` do `@tc96/database` (AC-6).
  - `src/tables/**` importa só `drizzle-orm`/`drizzle-orm/pg-core`; `src/validators/**` importa só `zod`; nenhum dos dois importa pacote da família.
  - O pacote não tem entrada `"."`; os `exports` são exatamente `./tables` e `./validators`, cada um com `types` e `default`.
  - `peerDependencies` são exatamente `drizzle-orm ^0.45.4` e `zod ^4.6.7`.
  - `emailSchema` e `nameSchema` aplicam `trim` antes de validar; `passwordSchema` aceita de 8 a 128 caracteres e recusa fora disso com as mensagens acima; `signInInput` exige senha não vazia, sem limite de tamanho.
  - Cada `validateX` devolve a primeira mensagem do schema correspondente ou `undefined`.
- **Erros:**
  - Um consumidor cuja tabela `users` não tem `id` inteiro não satisfaz `UsersTable` (erro de tipo na compilação).
  - Divergência entre o schema produzido e o snapshot do consumidor aparece como migration não vazia no `drift.test.ts` (o teste falha).
  - Um `import` fora do permitido em `src/tables/**` ou `src/validators/**` falha o `test/entries.test.ts`.
  - Validação recusada devolve a mensagem pt-BR do campo (`Informe um e-mail válido.`, `Informe seu nome.`, `Informe sua senha.`, `A senha precisa ter ao menos 8 caracteres.`, `A senha pode ter no máximo 128 caracteres.`).
  - Mensagens só em pt-BR na 0.1.0. [GAP: i18n por opção entra quando um consumidor pedir? — decides: dono]

#### 3. Pacote `@tc96/core-auth-config` (`packages/auth/config`)

- **Shape:**
  - `package.json`: `exports` `"."` → `dist/index.{js,d.ts}`; `peerDependencies`: `better-auth ^1.7.14`, `drizzle-orm ^0.45.4`, `zod ^4.6.7`; `dependencies`: `@tc96/core-auth-schemas: workspace:*` (só tipos: `AuthSchema`); dev: os mesmos de `schemas` mais `better-auth 1.7.14`.
  - `createAuth`, `Auth`, `AuthSession`, `AuthOptions`: o desenho decidido na primeira rodada, igual a `tc96-mono/packages/core/auth/src/auth.ts:26-33` mais `cookieDomain` de `lemind-mono/packages/core/auth/src/auth.ts:39`:

    ```ts
    import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core'
    import type { OrganizationOptions } from 'better-auth/plugins/organization'
    import type { AuthSchema } from '@tc96/core-auth-schemas/tables'

    export type AuthOptions = {
      /** O objeto de schema do consumidor: `users` e as seis tabelas de `authSchema`, com esses nomes de chave. Outras chaves são ignoradas. */
      schema: AuthSchema & Record<string, unknown>
      /** Pelo menos 32 caracteres de alta entropia (`openssl rand -base64 32`). */
      secret: string
      /** O origin da api, onde `/api/auth/*` é servido. */
      baseURL: string
      /** Origins que podem chamar `/api/auth/*` com credenciais (a web). */
      trustedOrigins?: string[]
      /** Domínio pai do cookie de sessão; host-only quando ausente. */
      cookieDomain?: string
      /** Opções do plugin organization do Better Auth, repassadas como estão. Padrão `{}`: plugin ligado, sem teams. */
      organization?: OrganizationOptions
    }

    export const createAuth = (db: PgDatabase<PgQueryResultHKT, any>, options: AuthOptions) => betterAuth({...})
    export type Auth = ReturnType<typeof createAuth>
    export type AuthSession = Auth['$Infer']['Session']
    ```

    Corpo: `betterAuth({ secret, baseURL, trustedOrigins, database: drizzleAdapter(db, { provider: 'pg', schema, usePlural: true }), advanced: { database: { generateId: 'serial' }, ...(cookieDomain && { crossSubDomainCookies: { enabled: true, domain: cookieDomain } }) }, emailAndPassword: { enabled: true }, plugins: [organization(options.organization ?? {})] })`, com `betterAuth` de `better-auth/minimal`. Plugin organization sempre ligado na 0.x. [GAP: `organization: false` muda o tipo `Auth`; entra na 0.2.0? — decides: dono]
  - `authEnv` (shape zod para o `createEnv` do consumidor, de `tc96-mono/apps/api/src/env.ts:12-14`): `{ BETTER_AUTH_SECRET: z.string().min(32), BETTER_AUTH_URL: z.url(), WEB_URL: z.url() }`.
  - `authClientEnv` (o que a web expõe ao navegador, de `tc96-mono/apps/web/src/env.d.ts:3-6` e `.env.example`): `{ PUBLIC_API_URL: z.url(), PUBLIC_ADMIN_URL: z.url() }`.
  - Testes: `test/auth.test.ts` (os 4 do tc96-mono mais os 2 de cookie do lemind) sobre `createTestDb()` de `test/db.ts` (PGlite + migrations de `test/drizzle`, gerado de `test/schema.ts` com `authSchema` do pacote `schemas`); `test/env.test.ts` (`authEnv` recusa segredo curto e URL inválida).
- **Invariantes** (cada uma com teste no pacote):
  - O usuário do Better Auth é a linha de `users` do consumidor; `usePlural` aponta os modelos para `users`, `sessions`, `accounts`, `verifications`, `organizations`, `members`, `invitations`; os ids são inteiros gerados pelo Postgres (`generateId: 'serial'`).
  - Better Auth devolve todo id como string (`session.user.id === '1'` para a linha `1`); quem chama uma função de core converte com `Number()`. `session.activeOrganizationId` chega como número apesar do tipo string: sempre `Number()`.
  - Cadastro por e-mail grava `users` e `accounts` (`providerId: 'credential'`, `accountId` igual ao id do usuário, `password` com hash, nunca a senha).
  - Login por e-mail responde 200 com `set-cookie` de sessão `HttpOnly`; `getSession({ headers })` lê a sessão desse cookie; senha errada responde 401; sem cookie, `getSession` é `null`.
  - Em `baseURL` `http` sem `cookieDomain`, o cookie chama `better-auth.session_token`, sem `Domain=` e sem `Secure`. Em `baseURL` `https` com `cookieDomain`, chama `__Secure-better-auth.session_token`, com `Domain=<cookieDomain>`, `Secure`, `HttpOnly`, `SameSite=Lax`.
  - `createOrganization` e `setActiveOrganization` gravam `organizations`, `members` (`role: 'owner'`) e `sessions.activeOrganizationId` como inteiros.
  - `authEnv` recusa `BETTER_AUTH_SECRET` com menos de 32 caracteres e `BETTER_AUTH_URL` ou `WEB_URL` que não sejam URL.
  - `peerDependencies` são exatamente `better-auth ^1.7.14`, `drizzle-orm ^0.45.4` e `zod ^4.6.7`; `@tc96/core-auth-schemas` entra só como tipo.
- **Erros:**
  - Um `schema` cujas tabelas divergem do que o Better Auth grava falha na primeira query do adapter, não no `createAuth`; o teste do pacote e o teste de drift do consumidor pegam isso antes.
  - `secret` com menos de 32 caracteres: recusado (pelo `authEnv` no env do consumidor e pelo Better Auth).
  - Senha errada no login: 401.

#### 4. Pacote `@tc96/core-auth-api` (`packages/auth/api`)

- **Shape:**
  - `package.json`: `exports` `"."`; `peerDependencies`: `elysia ^1.4.30`, `better-auth ^1.7.14`, `zod ^4.6.7` (o `unauthorizedProblemSchema` importa `zod` em runtime; decidido em 2026-11-07, Fase 4); `dependencies`: `@tc96/core-auth-config: workspace:*` (tipo `Auth`); dev: `elysia 1.4.30`, `better-auth 1.7.14`, `drizzle-orm 0.45.4`, `@electric-sql/pglite 0.5.12`, `@elysia/eden 1.4.10`, `@tc96/core-auth-schemas workspace:*`, `typescript`, `@types/bun`, `@tc96/config`.
  - `authPlugin(auth: Auth)`, igual a `tc96-mono/apps/api/src/utils/auth/index.ts:13-23`, sem depender do `problem` do consumidor:

    ```ts
    new Elysia({ name: 'better-auth' })
      .all('/api/auth/*', ({ request }) => auth.handler(request), { parse: 'none', detail: { hide: true } })
      .macro({
        auth: {
          async resolve({ set, status, request: { headers } }) {
            const session = await auth.api.getSession({ headers })
            if (!session) {
              set.headers['content-type'] = 'application/problem+json'
              return status(401, unauthorizedProblem())
            }
            return { user: session.user, session: session.session }
          },
        },
      })

    export const PROBLEM_CONTENT_TYPE = 'application/problem+json'
    export const unauthorizedProblem = () => ({ type: 'about:blank', title: 'Unauthorized', status: 401 })
    // `unauthorizedProblemSchema` (zod), para `response: { 401 }` de quem quiser tipar
    ```

    `PROBLEM_CONTENT_TYPE`, `unauthorizedProblem` e `unauthorizedProblemSchema` são exportados. `unauthorizedProblemSchema` é um schema zod, porque a api do tc96-mono declara `response` com zod (`tc96-mono/apps/api/src/app.ts:63`).
  - Testes: `test/auth-plugin.test.ts` com `app.handle` sobre PGlite (`createTestDb` + `createAuth` de `config`): `POST /api/auth/sign-up/email` 200 com cookie `better-auth.session_token` `HttpOnly`; `POST /api/auth/sign-in/email` 200 e senha errada 401; rota de teste `GET /private` com `auth: true` → 200 com `user.id` string e 401 Problem Details sem cookie; `GET /nope` → 404 do app, não do Better Auth (porta de `tc96-mono/apps/api/test/auth.test.ts:38-57`).
- **Invariantes:**
  - O handler ocupa só `/api/auth/*` (nunca `.mount` sem caminho: uma rota desconhecida continua 404 do app).
  - Uma rota com `{ auth: true }` recebe `user` e `session`, ou responde 401 `application/problem+json` com corpo `{ type: 'about:blank', title: 'Unauthorized', status: 401 }` sem chamar o handler.
  - O plugin é idempotente por `name` (`'better-auth'`): um `.use` em dois módulos sem `prefix` monta um só. **Fato** medido em 2026-11-07 (Elysia 1.4.30): um módulo com `prefix` registra um segundo handler em `/<prefix>/api/auth/*`, então o consumidor monta o plugin no app ou em módulos sem prefixo, como o `meModule` do tc96-mono.
  - `peerDependencies` são exatamente `elysia ^1.4.30`, `better-auth ^1.7.14` e `zod ^4.6.7`; `@tc96/core-auth-config` entra só pelo tipo `Auth`.
- **Erros:**
  - 401 `application/problem+json` em rota `{ auth: true }` sem sessão válida.
  - O 401 não leva `WWW-Authenticate` (renúncia à regra `HTTP-STATUS-10`, decidida em 2026-11-07 na Fase 4): a sessão é um cookie, sem esquema IANA que a descreva, e `Basic` abriria o diálogo de login do navegador; o contrato é o corpo Problem Details. Um teste fixa a ausência do header.
  - 401 do Better Auth na senha errada em `POST /api/auth/sign-in/email`.
  - 404 do app em qualquer rota fora de `/api/auth/*` que ele não declare.

#### 5. Build, artefatos e release em lockstep

- **Shape:**
  - Cada pacote: `build = bun build <entradas> --outdir dist --target node --format esm --packages external` (um bundle por entrada, sem import relativo) + `tsc -p tsconfig.build.json --emitDeclarationOnly`; `test/pack.test.ts` em cada pacote (`bun pm pack --dry-run` lista só `dist/**`, `package.json`, `README.md`); `workspace:*` entre pacotes da família, que o `bun pm pack` grava com a versão resolvida.
  - Versão única para a família: `scripts/release.ts` (porte de `tc96-parttens/scripts/release.ts`) exige que todos os `packages/auth/*/package.json` tenham a mesma versão e que o `bun.lock` já a reflita (o `bun pm pack` lê a versão do irmão no lockfile e empacotaria a antiga; **Fato** medido em 2026-11-07: `bun install`, mesmo com `--force` ou `--lockfile-only`, não atualiza a versão de um workspace no lock, e `--frozen-lockfile` passa com o lock velho; só regenerar o lock, `rm bun.lock && bun install`, a atualiza; os pack tests e o `release.ts` pegam o lock velho), `main` limpo igual a `origin/main`, sem a tag `core-auth-vX.Y.Z` e sem a versão no npm para nenhum pacote; `--dry-run` imprime `gh release create core-auth-vX.Y.Z --target main --generate-notes --latest --title core-auth-vX.Y.Z`. `CHANGELOG.md` único da família em `packages/auth/CHANGELOG.md` (Keep a Changelog), citado em cada README.
  - `.github/workflows/publish.yml` (de `tc96-parttens/.github/workflows/publish.yml`): em `release: published` com tag `core-auth-v*`, checkout da tag, confere `main`, `bun install --frozen-lockfile`, `typecheck`, `test`, `build`, confere que cada `packages/auth/*/package.json#version` é igual ao sufixo da tag, e, para cada pacote (ordem: `schemas`, `config`, `api`, depois os da CORE-03 quando existirem), `bun pm pack` seguido de `npm publish <tarball>.tgz --access public --provenance --tag latest`. **Fato** medido em 2026-11-07 (Fase 5): `npm publish` rodado no diretório do pacote não reescreve `workspace:*` nem `catalog:`, enquanto o `bun pm pack` 1.3.14 grava as versões resolvidas do `bun.lock`; por isso o workflow publica o tarball, nunca o diretório.
  - `release:check` = `bun run check && bun run pack:check` até a CORE-02 acrescentar o consumer check. Skill `npm-release` portada em `.claude/skills/npm-release/SKILL.md`.
  - O `check` da raiz constrói antes de lintar, tipar e testar (`bun run build && bun run format:check && bun run typecheck && bun run test && bun run test:scripts`, com `format:check = bun fmt --check`; ADR-0004): o `exports` de cada pacote aponta para `dist/`, então um pacote irmão (`config` sobre `schemas`) só resolve depois do build, e `bun run --filter` constrói em ordem de dependência. **Fato** medido em 2026-11-07 no review da Fase 3: o `bun pm pack` 1.3.14 ignora `publishConfig.exports` (o pacote sairia com `exports` apontando para `src/`), e uma condição de desenvolvimento faria testes e typecheck rodarem sobre fonte diferente do artefato publicado. Custo: num clone limpo, `bun test` ou `bun run typecheck` de um pacote que depende de outro exige `bun run build` antes (documentado nos READMEs).
  - A versão única em lockstep faz parte do ADR-0003; não há ADR próprio.
- **Invariantes:**
  - `bun run build` gera `dist/` (ESM + `.d.ts`) nos três pacotes; `exports` são `./tables` e `./validators` em `schemas`, `.` em `config` e em `api`.
  - O tarball de `bun pm pack` de cada pacote contém só `dist/**`, `package.json` e `README.md`; `workspace:*` e `catalog:` aparecem como as versões resolvidas (o manifesto empacotado ainda carrega `scripts` e `devDependencies`, inclusive `@tc96/config 0.0.0`, sem efeito na instalação).
  - `dist/` de cada entrada não tem imports relativos.
  - Os barrels de cada entrada usam `export * from './<arquivo>'`, nunca `export { x } from`: **Fato** medido em 2026-11-07, com `sideEffects: false` o `bun build` 1.3.14 emite um bundle inválido para um re-export nomeado (nomes exportados sem declaração). O teste de entradas de cada pacote constrói o bundle com `Bun.build`, exige todo export definido e fixa a lista pública de exports (`packages/auth/schemas/test/entries.test.ts` é a referência).
  - Uma GitHub release com a tag `core-auth-v0.1.0` publica `@tc96/core-auth-schemas@0.1.0`, `@tc96/core-auth-config@0.1.0` e `@tc96/core-auth-api@0.1.0` no npm com provenance, só depois de `typecheck`, `test`, `build` e da conferência tag × versão em cada pacote.
  - `scripts/release.ts` recusa versões diferentes entre os pacotes da família.
- **Erros:**
  - `test/pack.test.ts` falha se o tarball listar arquivo fora do conjunto acima.
  - Tag fora de `main`, ou sufixo da tag diferente de qualquer `packages/auth/*/package.json#version`: o workflow para antes do `npm publish`.
  - `typecheck`, `test` ou `build` vermelhos: o workflow para antes do `npm publish`.
  - `scripts/release.ts`: versões diferentes, `bun.lock` sem a versão nova (mensagem manda regenerar com `rm bun.lock && bun install`), `main` sujo ou diferente de `origin/main`, tag existente ou versão já no npm para algum pacote: o script recusa.
  - Os pack tests reconstroem o próprio `dist/`, que os irmãos resolvem pelo `exports`: `pack:check` e `test` da família nunca rodam com `--parallel` (medido: `--parallel` falha com TS2305/TS7016); os scripts da raiz são sequenciais.
  - Publicação pública no npm. [GAP: repos públicos e escopo `@tc96` no npm para seis pacotes públicos — decides: dono]

#### 6. Fundação do repositório tc96-core

- **Shape:**
  - Raiz: `package.json` (`name: tc96-core`, `private`, `packageManager bun@1.4.4` (decidido pelo dono em 2026-11-07, ADR-0004), `workspaces: ["packages/config", "packages/auth/*"]`, scripts `typecheck`, `test`, `lint = vp lint`, `format = vp check --fix`, `check = bun run lint && vp check && bun run typecheck && bun run test`, `build`, `pack:check`, `release:check`, `release = bun scripts/release.ts`); `bunfig.toml` com `linker = "hoisted"` e `[test] preload` reservado para a CORE-03; `.gitignore` (`node_modules`, `dist`, `.test-output`, `.env*` exceto `.env.example`/`.env.test`).
  - Sem Vite+ (ADR-0004): `bunfig.toml` com `[fmt]` (`printWidth 120`, `singleQuote`, `semi false`) e `[lint]` preparado para o `bun lint` estável; a direção da família é provada por `scripts/boundaries.test.ts` e pelos `test/entries.test.ts` de cada pacote, com o mapa em `scripts/auth-family.ts`: `packages/auth/schemas` não importa pacote da família; `config` só `schemas`; `api` só `config` e `schemas`; `actions` só `schemas`; `hooks` só `actions` e `schemas`; `forms` só `hooks`, `actions` e `schemas`; `packages/**` nunca importa `scripts/**`.
  - `packages/config`: cópia de `tc96-mono/packages/config` (`@tc96/config`, `tsconfig.base.json`).
  - `.github/workflows/check.yml`: cópia de `tc96-mono/.github/workflows/check.yml`; `publish.yml`: item 5.
  - `AGENTS.md` (inglês) e `README.md` (português); `.specs/`.
  - Versão do Bun. [GAP: versão do Bun padrão da fábrica (1.3.14 até decidir) — decides: dono]
- **Invariantes:**
  - `bun run check` passa no tc96-core.
  - O teste de fronteiras do tc96-core (`scripts/boundaries.test.ts`) barra cada import fora da direção da família e nenhum arquivo de `packages/**` importa `scripts/**`.
  - O `linker` é `hoisted` (uma cópia só de `drizzle-orm` no workspace).
  - `.gitignore` ignora `node_modules`, `dist`, `.test-output` e `.env*`, exceto `.env.example` e `.env.test`.
- **Erros:** nenhum visto por consumidor; as falhas são do CI (`check.yml` vermelho: `bun fmt --check`, typecheck, teste ou teste de fronteiras).

#### 7. Integração no tc96-mono (api e banco)

**Estado em 2026-11-07 (Fato):** feito no branch `feat/core-auth-adoption` do tc96-mono com a instalação simulada, porque o registro npm ainda não existe: os tarballs do `bun pm pack` ficam em `vendor/tc96-core/`, declarados como `file:` nos workspaces e em `overrides` na raiz (sem os `overrides`, o Bun busca a dependência transitiva exata no npm e falha). O Bun 1.3.14 não extrai esses tarballs (`ENOENT extracting tarball`, medido também com versões `0.1.0` nos workspaces); o tc96-mono subiu para `bun@1.4.4` no `packageManager` e nos três Dockerfiles (`oven/bun:1.4.4-alpine`). Quando o npm existir, os `file:` e os `overrides` viram as versões publicadas e a pasta `vendor/` sai.

- **Shape (o que muda no consumidor):**
  - Dependências: `@tc96/core-auth-schemas@0.1.0` e `zod` (já tem) em `@tc96/database`; `@tc96/core-auth-config@0.1.0`, `@tc96/core-auth-api@0.1.0` e `better-auth@1.7.14` (peer explícito) em `@tc96/api`; `bun.lock` atualizado.
  - `tc96-mono/packages/infra/database/src/schemas/auth.ts` passa a `import { authSchema } from '@tc96/core-auth-schemas/tables'` e `export const { organizations, sessions, accounts, verifications, members, invitations } = authSchema({ users })`. `@tc96/core-auth-schemas/tables` não casa com os padrões `**/core/**` e `@tc96/users` de `tc96-mono/vite.config.ts:46`.
  - `tc96-mono/apps/api/src/env.ts` → `createEnv({ ...databaseEnv, ...serverEnv, ...traceEnv, ...authEnv })` com `authEnv` de `@tc96/core-auth-config`.
  - `tc96-mono/apps/api/src/index.ts` → `createAuth` de `@tc96/core-auth-config` com `schema` de `@tc96/database/schemas`. `app.ts` e `modules/me/index.ts` → `import type { Auth } from '@tc96/core-auth-config'` e `authPlugin` de `@tc96/core-auth-api`; `apps/api/src/utils/auth/` removido; `apps/api/test/test-auth.ts` usa `createAuth` de `config` com `schema`.
  - `tc96-mono/packages/core/auth` removido.
  - `apps/api/test/auth.test.ts` fica igual.
  - Docs: `tc96-mono/AGENTS.md:3` lista `@tc96/core-auth-schemas`, `@tc96/core-auth-config`, `@tc96/core-auth-api` (dependências npm do tc96-core) no lugar de `@tc96/auth`; `AGENTS.md:17` reescreve o parágrafo Auth (`createAuth` de `config` com `schema`; tabelas por `authSchema({ users })` de `schemas/tables`; plugin de `api`; "mude as colunas no core e suba a versão da família"); `README.md` tira `packages/core/auth` da árvore e ajusta a contagem de testes (`README.md:98`).
- **Invariantes (o que deve continuar verdadeiro):**
  - `bun run db:generate` não escreve nada (zero migration); `test/drift.test.ts` e `test/tenancy.test.ts` do `@tc96/database` continuam verdes.
  - `schemas/auth.ts` mantém os mesmos nomes exportados: `organizations`, `sessions`, `accounts`, `verifications`, `members`, `invitations`.
  - `packages/core/auth` e `apps/api/src/utils/auth` não existem mais; `env.ts` usa `authEnv`.
  - `bun run check` passa, lint de direção incluso, e `apps/api/test/auth.test.ts` continua verde e é a prova do e-mail por HTTP: sign-up/email 200 com cookie HttpOnly; sign-in/email 200; senha errada 401; `GET /me` 200 com o cookie e 401 Problem Details sem.
  - O comportamento de e-mail + senha não muda.
- **Erros:**
  - `db:generate` que escreve uma migration após a troca indica divergência entre `authSchema` e o DDL atual (o `drift.test.ts` falha).
  - Divergência de tabelas entre `schema` e o que o Better Auth grava aparece na primeira query do adapter.
  - Rollback: voltar a versão da família.

### Critérios de aceitação

- AC-1 (config testado): no tc96-core, `bun run check` passa e `@tc96/core-auth-config` roda em PGlite sem Postgres os testes de cadastro por e-mail (`users` + `accounts` com hash, `user.id === '1'`, `row.id === 1`), login (200 com cookie; `getSession` lê o cookie), senha errada (401), sem cookie (`null`), organização com ids inteiros, e os dois casos de cookie (host-only em `http`; `__Secure-` + `Domain=` + `Secure` + `HttpOnly` + `SameSite=Lax` em `https` com `cookieDomain`); `authEnv` recusa segredo com menos de 32 caracteres e URL inválida.
- AC-2 (schemas fiel e puro): `authSchema({ users })` de `@tc96/core-auth-schemas/tables` devolve as seis tabelas com as colunas, defaults, FKs, índices e nomes de índice do tc96-mono; o `drift.test.ts` do pacote passa; `./validators` reproduz as mensagens e limites de `validators.ts` da web (trim, 8/128) para campo e para objeto; `src/tables/**` importa só `drizzle-orm`, `src/validators/**` só `zod`.
- AC-3 (api testado): `authPlugin(auth)` de `@tc96/core-auth-api`, montado num Elysia de teste sobre PGlite, responde 200 com cookie `HttpOnly` em `POST /api/auth/sign-up/email`, 200 em `sign-in/email`, 401 com senha errada, 401 `application/problem+json` numa rota `{ auth: true }` sem cookie e 200 com `user` e `session` com cookie, e deixa `GET /nope` para o app (404 do app).
- AC-4 (artefatos): `bun run build` gera `dist/` (ESM + `.d.ts`) nos três pacotes; `bun pm pack` de cada um produz tarball só com `dist/`, `package.json`, `README.md`; `exports` são `./tables` e `./validators` em `schemas`, `.` em `config` e em `api`; peers: `schemas` (`drizzle-orm`, `zod`), `config` (`better-auth`, `drizzle-orm`, `zod`), `api` (`elysia`, `better-auth`, `zod`); `bun pm pack` grava `workspace:*` como a versão resolvida.
- AC-5 (release em lockstep): uma GitHub release com a tag `core-auth-v0.1.0` publica `@tc96/core-auth-schemas@0.1.0`, `@tc96/core-auth-config@0.1.0` e `@tc96/core-auth-api@0.1.0` no npm com provenance, depois de typecheck, test, build e da conferência tag × versão em cada pacote; `scripts/release.ts` recusa versões diferentes entre os pacotes da família.
- AC-6 (banco do consumidor): no tc96-mono, `packages/infra/database/src/schemas/auth.ts` passa a ser `authSchema({ users })` de `@tc96/core-auth-schemas/tables`, com os mesmos nomes exportados; `bun run db:generate` não escreve migration; `test/drift.test.ts` e `test/tenancy.test.ts` passam.
- AC-7 (api do consumidor): no tc96-mono, `packages/core/auth` e `apps/api/src/utils/auth` deixam de existir; `env.ts` usa `authEnv`; a api monta `createAuth` de `config` e `authPlugin` de `api`; `bun run check` passa, incluindo `apps/api/test/auth.test.ts` (sign-up/email 200 com cookie HttpOnly; sign-in/email 200; senha errada 401; `GET /me` 200 com o cookie e 401 Problem Details sem).
- AC-8 (documentação): `tc96-mono/AGENTS.md` e `README.md` citam os três pacotes e não citam mais `@tc96/auth`; o tc96-core tem `AGENTS.md`, `README.md`, `packages/auth/CHANGELOG.md` e `.specs/` com esta feature; o teste de fronteiras do tc96-core (`scripts/boundaries.test.ts`) prova a direção `api → config → schemas`.

### O que já existe

Tudo abaixo é **Fato**.

- tc96-core: vazio, só `.git`, remoto `git@github.com:gblsmlo/tc96-core.git`, branch `main` sem nenhum commit — `facts.md`, seção Repositórios (sem `arquivo:linha`)
- tc96-mono é o template de monorepo Bun e consumidor de referência — `tc96-mono/README.md:1-3`
- Pacotes do tc96-mono, incluindo `@tc96/auth (domain, Better Auth)`; toolchain Vite+ (`vp`) e `bun test` — `tc96-mono/AGENTS.md:3`
- Root do tc96-mono: `packageManager: bun@1.3.14`; workspaces; scripts `typecheck`, `test` e `check` — `tc96-mono/package.json:4`, `tc96-mono/package.json:5-8`, `tc96-mono/package.json:25`, `tc96-mono/package.json:26`, `tc96-mono/package.json:29`
- `linker = "hoisted"`, para uma cópia só de `drizzle-orm` — `tc96-mono/bunfig.toml:4`
- `tsconfig.base.json` com `module: Preserve`, `moduleResolution: bundler`, `strict`, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`, `noEmit: true`, `types: ["bun"]` — `tc96-mono/packages/config/tsconfig.base.json`
- Lint de direção: `packages/core/**` não importa apps; `packages/infra/**` não importa apps nem `@tc96/users`, `**/core/**` — `tc96-mono/vite.config.ts:30`, `tc96-mono/vite.config.ts:38-46`
- CI: `bun-version-file: package.json`, `bun install --frozen-lockfile`, `bun run check` — `tc96-mono/.github/workflows/check.yml:23`, `tc96-mono/.github/workflows/check.yml:29`, `tc96-mono/.github/workflows/check.yml:30`
- Guardrails: MONO-02, `packages/infra` nunca importa `packages/core`, contrato de um core package em `src/contract.ts`, `createDb(url)` só na raiz de composição, core packages recebem `db` como primeiro argumento — `tc96-mono/AGENTS.md:34-37`
- `@tc96/database/schemas` só pode importar `drizzle-orm`, `drizzle-orm/pg-core`, `drizzle-zod` e `zod`; drizzle-kit é dono das migrations; `test/drift.test.ts` falha quando `src/schemas` mudou sem `db:generate` — `tc96-mono/AGENTS.md:13`
- Parágrafo Auth: `createAuth(db, { secret, baseURL })`, `usePlural`, `generateId: 'serial'`, plugin organization sem teams, nunca `npx auth generate` nem `auth migrate`, api serve `/api/auth/*`, rota opta por sessão com `{ auth: true }` — `tc96-mono/AGENTS.md:17`
- Contagem de testes e seção "Acrescentando uma entidade" — `tc96-mono/README.md:98`, `tc96-mono/README.md:105`
- `@tc96/auth` local: dependências `@tc96/database: workspace:*`, `better-auth: 1.7.14`; dev `@electric-sql/pglite 0.5.12`, `@types/bun 1.4.4`, `typescript 7.0.2` — `tc96-mono/packages/core/auth/package.json:14-15`, `tc96-mono/packages/core/auth/package.json:19-21`
- `createAuth`, `AuthOptions`, `Auth`, `AuthSession` atuais — `tc96-mono/packages/core/auth/src/auth.ts:4`, `tc96-mono/packages/core/auth/src/auth.ts:7-13`, `tc96-mono/packages/core/auth/src/auth.ts:25`, `tc96-mono/packages/core/auth/src/auth.ts:26-33`, `tc96-mono/packages/core/auth/src/auth.ts:36`, `tc96-mono/packages/core/auth/src/auth.ts:37`
- 4 testes de auth em PGlite via `createTestDb()` — `tc96-mono/packages/core/auth/test/auth.test.ts`
- README do `@tc96/auth` local com as decisões "Uma identidade só", "O id sai como string", "As tabelas são do `@tc96/database`", "O `db` é o primeiro argumento", "Hoje só e-mail e senha" — `tc96-mono/packages/core/auth/README.md`
- `@tc96/database`: exports `./schemas` e `./testing`, scripts `db:generate`/`db:migrate`, versões de `drizzle-orm`, `drizzle-zod`, `zod`, `pglite`, `drizzle-kit`, `postgres` — `tc96-mono/packages/infra/database/package.json:8`, `:11`, `:14`, `:15`, `:22-24`, `:27-31`, `:38`, `:40`
- `Database = PgDatabase<PgQueryResultHKT, Schema>` e `createDb` — `tc96-mono/packages/infra/database/src/clients/postgres.ts:9`, `tc96-mono/packages/infra/database/src/clients/postgres.ts:12`
- `schemas/index.ts` reexporta `users` e `auth` — `tc96-mono/packages/infra/database/src/schemas/index.ts:2-3`
- Tabela `users` — `tc96-mono/packages/infra/database/src/schemas/users.ts:5-10`
- `timestamps` — `tc96-mono/packages/infra/database/src/schemas/columns.ts`
- Seis tabelas de auth com colunas, FKs, defaults e índices (`organizations` `:10`; `sessions` `:19-31`, FK `set null` em `:28`; `accounts` `:34-50`; `verifications` `:53-62`; `members` `:70-81`; `invitations` `:85-101`) — `tc96-mono/packages/infra/database/src/schemas/auth.ts`
- Migrations `0001_auth.sql`, `0002_organizations.sql`, `0003_app_role.sql` (custom, RLS) e journal com 4 entradas — `tc96-mono/packages/infra/database/drizzle/0001_auth.sql`, `tc96-mono/packages/infra/database/drizzle/0002_organizations.sql`, `tc96-mono/packages/infra/database/drizzle/0003_app_role.sql`, `tc96-mono/packages/infra/database/drizzle/meta/_journal.json`
- `createTestDb()` — `tc96-mono/packages/infra/database/src/testing.ts:15-17`
- Teste de drift: `generateMigration(snapshot, current)` igual a `[]` — `tc96-mono/packages/infra/database/test/drift.test.ts:2`, `tc96-mono/packages/infra/database/test/drift.test.ts:13-20`
- Teste de tenancy: allowlist `notTenantOwned` com as sete tabelas; `findTenantIsolationViolations` igual a `[]` — `tc96-mono/packages/infra/database/test/tenancy.test.ts:14-21`, `tc96-mono/packages/infra/database/test/tenancy.test.ts:83-84`
- `@tc96/api`: dependência `@tc96/auth: workspace:*`, `elysia 1.4.30`, dev `pglite`, dev `drizzle-orm 0.45.4` — `tc96-mono/apps/api/package.json:18`, `:23`, `:27`, `:31`
- Montagem atual de `createAuth` na api — `tc96-mono/apps/api/src/index.ts:1`, `tc96-mono/apps/api/src/index.ts:15`, `tc96-mono/apps/api/src/index.ts:16-20`, `tc96-mono/apps/api/src/index.ts:21`
- Env: `BETTER_AUTH_SECRET: z.string().min(32)`, `BETTER_AUTH_URL`, `WEB_URL` — `tc96-mono/apps/api/src/env.ts:12-14`
- `import type { Auth }`, `ApiDeps`, `authPlugin(auth)`, `meModule(db, auth)` — `tc96-mono/apps/api/src/app.ts:5`, `tc96-mono/apps/api/src/app.ts:17`, `tc96-mono/apps/api/src/app.ts:69-70`, `tc96-mono/apps/api/src/app.ts:76`
- `authPlugin` (handler `/api/auth/*` e macro `auth` com 401 Problem Details) — `tc96-mono/apps/api/src/utils/auth/index.ts:13-23`
- `GET /me` com `auth: true` — `tc96-mono/apps/api/src/modules/me/index.ts:1`, `tc96-mono/apps/api/src/modules/me/index.ts:17-20`
- `createTestAuth(db)` — `tc96-mono/apps/api/test/test-auth.ts:1-6`
- Testes da api para `/api/auth/*` e `GET /me` — `tc96-mono/apps/api/test/auth.test.ts:38-57`, `tc96-mono/apps/api/test/auth.test.ts:59-73`
- Validadores da web: `EMAIL_FORMAT`, `MIN_PASSWORD_LENGTH = 8`, `MAX_PASSWORD_LENGTH = 128`, `validateEmailFormat`, `validateName`, `validateRequiredPassword`, `validatePassword` com as mensagens pt-BR — `tc96-mono/apps/web/src/features/auth/lib/validators.ts:1`, `tc96-mono/apps/web/src/features/auth/lib/validators.ts:4-5`, `tc96-mono/apps/web/src/features/auth/lib/validators.ts:7-26`
- Env do navegador da web: `ImportMetaEnv { PUBLIC_API_URL; PUBLIC_ADMIN_URL }` — `tc96-mono/apps/web/src/env.d.ts:3-6`
- `@tc96/web`: `better-auth 1.7.14` (cliente), `createAuthClient`; o admin (`:4000`) não tem feature de auth; `.env.example` da api e da web — `tc96-mono/apps/web/package.json:20`, `tc96-mono/apps/web/src/features/auth/lib/auth-client.ts:1,7`, `tc96-mono/apps/admin/src/routes/__root.tsx`, `tc96-mono/apps/api/.env.example`, `tc96-mono/apps/web/.env.example`
- lemind-mono diverge com `cookieDomain`, opções do plugin organization, `schema.member.additionalFields`, hooks e colunas extras — `lemind-mono/packages/core/auth/src/auth.ts:17`, `:31`, `:39`, `:44-47`, `:49`, `:50-56`; `lemind-mono/packages/infra/database/src/schemas/auth.ts:37`, `:38`, `:51-55`, `:58-63`, `:67`, `:76`, `:79,97,119,131`
- Testes de cookie do lemind — `lemind-mono/packages/core/auth/test/auth.test.ts:117-134`
- Patterns de proxy/guards do admin do lemind (lado cliente, CORE-03) — `lemind-mono/apps/admin/src/features/auth/api/auth-proxy.ts:7`, `lemind-mono/apps/admin/src/features/auth/api/get-session.ts:8`, `lemind-mono/apps/admin/src/features/auth/guards.ts:12`
- Patterns do lemind vêm do tc96 parttens como fonte somente leitura — `lemind-mono/AGENTS.md:50`
- Catalog do lemind (`better-auth 1.7.14`, `drizzle-orm 0.45.4`, `@electric-sql/pglite 0.5.12`, `typescript 7.0.2`, `@types/bun 1.4.4`, `zod 4.6.7`) — `lemind-mono/package.json` (catalog)
- tc96-parttens: `@tc96/parttens` 0.22.0 no npm; `packageManager bun@1.4.2`; `release:check`, `pack:check`, `release`; workflow `publish.yml` e `release-check.yml`; skill `npm-release` — `tc96-parttens/AGENTS.md:7`, `tc96-parttens/package.json:5`, `tc96-parttens/package.json:34`, `tc96-parttens/package.json:45`, `tc96-parttens/package.json:46`, `tc96-parttens/.github/workflows/publish.yml:4`, `tc96-parttens/.github/workflows/publish.yml:47`, `tc96-parttens/.github/workflows/publish.yml:55`, `tc96-parttens/.github/workflows/publish.yml:57`, `tc96-parttens/.github/workflows/release-check.yml`, `tc96-parttens/.claude/skills/npm-release/SKILL.md:15-17`, `tc96-parttens/.claude/skills/npm-release/SKILL.md:28-68`

### Decisões de fronteira

Todas são **Proposta**.

- A família é um pacote por responsabilidade (`schemas`, `config`, `api` aqui; `actions`, `hooks`, `forms` na CORE-03), cada um com os peers certos e lint de direção; formulários são core com UI injetada e o shell é do tc96-ui — ADR-0003.
- Os pacotes são distribuídos como dependência npm versionada, não como fonte copiada: código de segurança e de persistência precisa de versão única e upgrade por semver — ADR-0001.
- As tabelas de auth são uma fábrica (`authSchema`) adotada pelo `database` do consumidor, que continua dono das migrations; o `schema` é injetado em `createAuth` — ADR-0002.
- `better-auth`, `drizzle-orm`, `zod` e `elysia` são `peerDependencies`, cada um só nos pacotes que o usam: o consumidor precisa de uma cópia só de `drizzle-orm` e da mesma versão de `better-auth` que o cliente web.
- `schemas` não tem entrada `"."` e expõe `./tables` e `./validators` separados: o `database` do consumidor carrega `drizzle-orm` sem puxar `zod` (e vice-versa), e cada entrada tem uma API pública própria (`FSD-API-02`).
- Um bundle por entrada com `bun build`, sem imports relativos: o `drizzle-kit` roda em Node, e ESM do Node não resolve imports relativos sem extensão.
- A versão é uma só para a família e a tag leva o prefixo `core-auth-vX.Y.Z`: os pacotes se importam entre si, e o lockstep evita matriz de compatibilidade e um `CHANGELOG` por pacote.
- O plugin organization fica sempre ligado na 0.x, com opções repassadas como estão: prepara a fase 2 (lemind) sem migrá-lo agora.
- Todo id do Better Auth é string; quem chama funções de core converte com `Number()`: invariante herdada do tc96-mono.
- `GET /me` e o contrato `users` ficam no consumidor; o plugin `api` traz só o 401 Problem Details que a macro precisa, e o utilitário genérico vira `@tc96/core-http` na fase 3.
- O FSD v2.1 é referência de responsabilidades, direção de import e API pública, não o layout do consumidor, que é Feature-Based (`REACT-ARCH-*`).
- ADR-0001, ADR-0002 e ADR-0003: `Accepted` pelo dono em 2026-11-07.

### Alternativas pesadas

| Alternativa | Por que perdeu |
| --- | --- |
| Um pacote `@tc96/core-auth` com subpaths (`/schema`, `/api`, `/forms`) | `peerDependencies` são do pacote inteiro: o `database` do consumidor puxaria `elysia` e `react` como peers; um pacote por responsabilidade dá a cada um os peers certos e o lint de direção. (ADR-0003) |
| Registry + CLI que copia o fonte (modelo tc96-parttens) | Versão única e semver para código de segurança; cópias já divergiram; o consumidor já não edita fonte instalado. (ADR-0001) |
| `GET /me` no pacote `api` | Depende do contrato `users` do produto (`UsersModel.user`); fica no consumidor, usando a macro do core. |
| Problem Details inteiro no pacote `api` | É transversal à api; vira `@tc96/core-http` na fase 3; o plugin leva só o 401. |
| Versão independente por pacote | Os pacotes se importam (`forms → hooks → actions → schemas`); lockstep evita matriz de compatibilidade e um `CHANGELOG` por pacote. |
| Validadores só como funções (sem zod) | A api e os testes precisam validar o objeto inteiro; zod dá os dois (objeto e campo) de uma fonte. |

### Transversais

- **Segurança e privacidade:** a senha nunca sai de `accounts.password` (hash); o segredo vem do env do app (`BETTER_AUTH_SECRET`, mínimo 32); cookie `HttpOnly`, `Secure` em https; CORS e `trustedOrigins` continuam no consumidor; publicação com `--provenance`.
- **Migração e rollout:** zero migration no tc96-mono; `packages/auth/CHANGELOG.md` diz quando rodar `db:generate`; rollback = voltar a versão da família.

### Lacunas abertas

- [GAP: nome `@tc96/core-auth-<responsabilidade>` (seis pacotes, lockstep) — decides: dono]
- [GAP: `organization: false` muda o tipo `Auth`; entra na 0.2.0? — decides: dono]
- [GAP: repos públicos e escopo `@tc96` no npm para seis pacotes públicos — decides: dono]
- [GAP: mensagens dos validadores só em pt-BR na 0.1.0; i18n por opção entra quando um consumidor pedir — decides: dono]
- [GAP: o admin do tc96-mono passa a ler a sessão em qual fase (3 ou 5)? — decides: dono]

### Fora deste arquivo

| Pertence a | O quê |
| --- | --- |
| a lista de tarefas (`doc-tasks`) | ordem dos passos, arquivos, comandos |
| o PRD ou a feature (`doc-prd`, `doc-feature`) | por que a feature existe e seus critérios de aceitação |
| um ADR (`doc-adr`) | ADR-0001 (dependência npm), ADR-0002 (fábrica de schema; migrations do consumidor) e ADR-0003 (família de pacotes por responsabilidade) |
| a CORE-03 | os pacotes `actions`, `hooks` e `forms` e a adoção pela web |
| a CORE-02 | o consumer check |
