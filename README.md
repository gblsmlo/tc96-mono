# tc96-mono

Template de projeto em monorepo Bun, com `users` como entidade base. Quatro camadas, cada uma dependendo só da de baixo:

```
database  ◄──  packages/core/users  ◄──  apps/api  ◄┈┈ type App ┈┈  apps/admin
(Postgres)     tabela, contrato,         Elysia: módulo     TanStack Start: feature
               funções (db, input)       users (CRUD)       users (lista e detalhe)
```

`──►` é import de código. `┈┈►` é import só de tipo: em runtime, o admin conversa com o api por HTTP.

## Estrutura

```
tc96-mono/
  package.json            workspaces: apps/*, packages/core/*, packages/infra/*
  bunfig.toml             linker = "hoisted": uma cópia só do drizzle-orm para todos
  packages/config/        @tc96/config: tsconfig.base.json, as flags que todo pacote estende (sem paths, MONO-05)
  vite.config.ts          lint, formato e a direção das dependências (Vite+)
  docker-compose.yml      Postgres, api e admin
  apps/                   o que sobe
    api/                  @tc96/api: Elysia por feature, com banco e migrations próprios
    admin/                @tc96/admin: TanStack Start, Feature-Based Architecture
    web/                  @tc96/web: site público em Astro
  packages/               o que é consumido
    core/                 o domínio: o que o negócio é
      users/              @tc96/users: tabela, schemas base, contrato, tipos, CRUD
    infra/                o técnico: não conhece nenhuma tabela
      database/           @tc96/database: connectPostgres, migratePostgres, createTestDb
    auth/                 a família de auth como fonte: @tc96/auth-{schemas,config,api,actions,hooks,forms}
    tooling/              os kits de teste: @tc96/test-kit, @tc96/package-checks
```

A autenticação é a família `@tc96/auth-*`, trazida do [tc96-core](https://github.com/gblsmlo/tc96-core) como fonte em `packages/auth/*` (sem build, `exports` para `./src`). O lado do servidor: `@tc96/auth-schemas` (as tabelas do Better Auth, que o `@tc96/database` adota com `authSchema({ users })` em `src/schemas/auth.ts` e migra com o próprio `db:generate`; os validadores; e, em `./env`, o `authClientEnv` isomórfico), `@tc96/auth-config` (`createAuth` e `authEnv`, chamados pela raiz de composição do api) e `@tc96/auth-api` (o plugin do Elysia, com o handler em `/api/auth/*` e a macro `auth`); o api importa os dois direto. O lado do cliente, na web: `@tc96/auth-actions` (as ações de entrar e criar conta, as mensagens, os toasts e o `redirectTo`), `@tc96/auth-hooks` (`createAuthClient` e os hooks dos formulários) e `@tc96/auth-forms` (`SignInForm`, `SignUpForm` e `AuthFormsProvider`). As páginas de `apps/web/src/features/auth` montam os formulários dentro de `AuthFormsProvider`, que injeta os componentes do `@tc96/ui` (`lib/auth-forms-ui.ts`); validação, mensagens e ações vêm da família, e a página decide para onde ir no `onSuccess`. Uma coluna nova nessas tabelas muda em `packages/auth/schemas` (até a fase 2 da TPL-01, que as torna tabelas concretas do `@tc96/database`), seguida de `db:generate`. `packages/tooling/*` guarda os kits de teste (`@tc96/test-kit`, `@tc96/package-checks`).

| Camada | Onde | Dono de |
| --- | --- | --- |
| database | `apps/api/drizzle/` + `apps/api/src/db/` | as migrations e a lista de tabelas deste banco |
| package | `packages/core/users` | a tabela, os schemas, as regras e o acesso a dados |
| api | `apps/api/src/modules/users` | a porta HTTP: valida, chama o pacote, traduz em status |
| admin | `apps/admin/src/features/users` | a tela e a jornada; lê o api pelo `type App` |

## As regras que seguram o desenho

- **A dependência vai numa direção só:** `apps → packages/core → packages/infra`. O `lint` do `vite.config.ts` barra os dois sentidos errados: `packages/` importando `apps/` (`MONO-02`) e `infra` importando `core`.
- **Entre apps, só tipo** (`MONO-03`). O admin importa `type App` do api, e nenhuma linha do servidor vai junto.
- **A tabela é a fonte única** (`DRZ-ZOD-01`). Os schemas base saem dela, o contrato os recorta, os tipos são inferidos. Nenhum tipo de usuário é escrito à mão.
- **O que sai é uma lista explícita** (`DRZ-ZOD-03`, OWASP API3:2023). `publicUserFields` decide os campos da resposta e das queries. Uma coluna nova não sai até alguém acrescentá-la ali.
- **O contrato tem uma versão só** (`MONO-04`). O api e o admin validam com os schemas do pacote.
- **O banco é de quem faz o deploy.** As migrations ficam no app (`apps/api/drizzle`), e não no pacote, porque cada banco tem um dono.

## O caminho de um pedido

```
 navegador ─► apps/admin  routes/users.index.tsx          validateSearch: listUsersQuery
                          │ loader → listUsersFn (server function, valida de novo)
                          │ treaty<App do api>(API_URL).users.get({ query })
                          ▼ HTTP
              apps/api  modules/users/index.ts           valida (UsersModel.listQuery)   ✗ 422
                          │ listUsers(db, query)
                          ▼
              packages/core/users  listUsers           select só de publicUserFields
                          ▼
              Postgres  users
```

## Instalação

```bash
bun install
docker compose up -d db                       # só o Postgres
```

## Configuração

Cada app deployável tem seu próprio `.env`, mais um para o `packages/infra/database` (drizzle-kit e seed). Copie os templates:

```bash
cp apps/api/.env.example apps/api/.env
cp apps/admin/.env.example apps/admin/.env
cp packages/infra/database/.env.example packages/infra/database/.env
```

Depois aplique as migrations e suba os apps:

```bash
bun run db:migrate                            # aplica packages/infra/database/drizzle
bun run dev                                   # api em :3001, admin em :4000, web em :3000
```

### Prompt para o agente configurar

Para pedir a um agente (Claude Code ou outro) que prepare o ambiente local, use:

> Configure o ambiente de dev deste repo: rode `bun install`, suba o Postgres com `docker compose up -d db`, copie os arquivos de env com `cp apps/api/.env.example apps/api/.env && cp apps/admin/.env.example apps/admin/.env && cp apps/web/.env.example apps/web/.env && cp packages/infra/database/.env.example packages/infra/database/.env`, aplique as migrations com `bun run db:migrate` e confirme que `bun run dev` sobe sem erro.

Tudo em containers: `docker compose up -d --build` (api em :3001, admin em :4000).

```bash
bun run typecheck     # os 9 pacotes
bun run test          # database (23), api (18), users (16), admin (8), observability (5), env (3), web (2); o banco em PGlite, sem Postgres
bun run lint          # Vite+ (oxlint): lint e direção das dependências
bun run format        # aplica o formato e organiza os imports
```

O CI (`.github/workflows/check.yml`) roda `bun run check` em todo PR e em push na `main`.

## Acrescentando uma entidade

Exemplo: `projects`.

1. **Pacote:** `packages/core/projects/`, no mesmo formato de `users`:
   - `schema.ts`: a tabela e os schemas base;
   - `contract.ts`: a lista do que sai e os schemas de pedido;
   - `types.ts`;
   - `repository.ts` com funções `(db, input)`;
   - testes em PGlite.
2. **Banco:** acrescente a tabela em `apps/api/src/db/client.ts` (`schema`) e em `apps/api/drizzle.config.ts`. Depois rode `bun run db:generate`.
3. **api:** crie `apps/api/src/modules/projects/` com `index.ts`, `service.ts` e `model.ts`, e acrescente `.use(projectsModule(db))` em `app.ts`.
4. **admin:** crie `apps/admin/src/features/projects/` e as rotas. O client do api fica na feature que o usa, e vai para `features/core/` quando a terceira feature precisar dele (`REACT-ARCH-08`).
5. **Infra:** só se uma peça técnica se repetir em dois lugares (`MONO-01`), ela vira um pacote em `packages/infra/`.
