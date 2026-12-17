# @tc96/web

Site público, em Astro, com ilhas React: as páginas de auth e as telas de tasks. Roda em :3000.

```bash
bun run dev
```

## Estrutura

```
src/
  pages/        as rotas do Astro: um layout de documento e a página da feature; sem lógica
  layouts/      os layouts: auth-layout.astro e app-layout.astro (documentos) e workspace-layout.tsx (o WorkspaceLayout
                do @tc96/ui com a marca da web, que provê o store do workspace por contexto)
  features/     uma pasta por capacidade (auth, tasks, form-example), cada uma com pages/, components/, hooks/, lib/ e o
                index.ts, que exporta as páginas que as rotas montam
  hooks/        hooks que não conhecem capacidade
  config/       constants.ts (valores fixos e rotas), vocabulary.ts (as palavras das telas) e outra configuração estática
  components/   componentes sem capacidade, usados por duas ou mais features
  env.ts        a única leitura do ambiente
```

O que vai em cada pasta, e por quê, está em [`docs/architecture/overview.md`](../../docs/architecture/overview.md), seção 7.

## Telas de tasks

`/tasks` e `/tasks/detail?id=<id>` montam `TasksPage` e `TaskSinglePage` (`src/features/tasks`) dentro do `app-layout.astro`. Cada estado é uma página que envolve o `WorkspaceLayout`: `tasks-page` (a lista), `task-single-page` (uma task), `tasks-empty-page` (nenhuma ainda) e `task-error-page` (sem sessão, sem organização, task de outra organização, ou a api fora). A `TasksPage` envolve os estados num `WorkspaceProvider`, então o aviso "Task criada.", postado na página vazia, continua quando a lista toma o lugar dela. A feature chama a api pelo Eden, com o cookie da sessão (`credentials: 'include'`).

## Env

`src/env.ts` é o único arquivo de `src/**` que usa `import.meta.env` (o `test/env-boundary.test.ts` falha para qualquer outro, em `.ts`, `.tsx`, `.js`, `.jsx`, `.mts`, `.mjs`, `.cts`, `.cjs`, `.astro` e `.mdx`, escrito de qualquer jeito: por nome, por índice, desestruturado, com `?.` ou quebrado em linhas). As exceções são as flags do Astro e do Vite, que nenhum deploy configura: `.MODE`, `.DEV`, `.PROD`, `.SSR`, `.BASE_URL` e `.SITE`. Ele valida as duas variáveis com `zod` sobre `authClientEnv` (`@tc96/auth-schemas/env`), com a mesma mensagem do `createEnv`, e exporta `env`; o resto do código importa `env`.

| Variável | O que é |
| --- | --- |
| `PUBLIC_API_URL` | A origem do api, que o cliente do Better Auth chama direto do navegador, com o cookie de sessão. |
| `PUBLIC_ADMIN_URL` | A origem do admin, para onde o login e o cadastro mandam o usuário. |

As duas precisam ser URLs `http:` ou `https:`. O Vite troca cada `import.meta.env.PUBLIC_*` pelo valor no build, e os islands (`client:load`) também são renderizados no build. Por isso uma variável ausente ou inválida derruba o `astro build` com o nome dela, em vez de publicar uma página que manda para `/undefined`:

```text
$ PUBLIC_ADMIN_URL= bun run build:web
[ERROR] [build] Caught error rendering /sign-in: Error: Invalid environment: PUBLIC_ADMIN_URL
✖ Invalid URL
  → at PUBLIC_ADMIN_URL
```

Em desenvolvimento os valores vêm de `apps/web/.env` (copie do `.env.example`); nos testes, de `apps/web/.env.test`, com URLs fixas.

## Páginas de auth

`/sign-in`, `/sign-up`, `/forgot-password` e `/reset-password` (`src/features/auth`) renderizam os blocos `Login6`, `Signup6`, `ForgotPassword6` e `ResetPassword6` de `@tc96/ui/blocks/auth/*` e falam com o Better Auth do api. Os quatro vêm do `@tc96/cli` (`components.json` na raiz):

- **Validação e chamadas vêm da família de auth.** `lib/auth-field-errors.ts` valida os valores do bloco com `@tc96/auth-schemas/validators`; as páginas chamam `signInWithEmail`, `signUpWithEmail` e `resetPassword` de `@tc96/auth-actions` sobre o cliente de `lib/auth-client.ts` (`createAuthClient` de `@tc96/auth-hooks`, em `PUBLIC_API_URL`). Os textos de erro são os da família.
- **Nenhum `?redirect=`.** As páginas de auth não leem nem escrevem destino na URL. Depois do login, vão sempre para a home do admin (`lib/admin-home.ts`), e o admin volta para a página pedida pelo cookie de retorno (`RETURN_TO_COOKIE_NAME`), que só ele lê (veja o README do admin). Um `?redirect=` escrito na URL é ignorado.
- **Uma navegação só (#93).** Enquanto `useRedirectSignedIn` devolve `true` (sessão desconhecida ou visitante logado a caminho do admin), `/sign-in` e `/sign-up` mostram `Verificando sua sessão…` (`role="status"`) no lugar do formulário. Depois de um login aceito, a página não navega: o hook sai quando a sessão nova aparece, uma vez só. Por isso o HTML do build nunca tem `<form>`.
- **Sair.** As telas logadas (`/tasks` e `/tasks/detail`) mostram "Sair" (`SignOutButton`, no slot `account` do `app-layout.astro`): ele chama `signOut` de `@tc96/auth-actions`, que encerra no api a sessão que o admin também lê, e abre `/sign-in`. Sair na web deixa o admin sem sessão, e sair no admin deixa a web sem sessão. Uma falha mostra o motivo e fica na página.
- **Sem `Referer`.** Todas as páginas de auth têm `<meta name="referrer" content="no-referrer">` (`layouts/auth-layout.astro`), então nem o token do reset nem nenhuma query saem nas chamadas que a página faz.
- **`/sign-up`** manda `callbackURL` = a home do admin. Quando o api cria a conta sem sessão (verificação de e-mail), a página mostra "Confirme seu e-mail" e não navega. Um e-mail que já tem conta recebe a mesma tela: o api responde igual nos dois casos (o provedor de e-mail é obrigatório em produção, veja `apps/api/README.md`), e a página nunca marca o campo de e-mail com um erro do api, só o alerta do formulário.
- **`/forgot-password`** pede o link com `redirectTo` = `/reset-password` absoluto na origem da web e mostra "Confira seu e-mail" com o texto neutro (igual exista a conta ou não), que a página passa em `labels` no lugar do texto padrão do bloco, e "Reenviar e-mail" pede o link de novo para o mesmo endereço. A rota usa `client:only="react"`, então o HTML do build não tem formulário.
- **`/reset-password`** lê o `?token=` num efeito, depois da hidratação, e o tira da barra de endereço com `history.replaceState`. Sem token, mostra "Este link é inválido ou expirou." Com a nova senha salva, vai para `/sign-in`.

## Testes

```bash
bun test
```

O `bunfig.toml` da web carrega os preloads `@tc96/test-kit/happy-dom` e `@tc96/test-kit/testing-library` (StrictMode). O `test/auth-pages.test.tsx` renderiza as três páginas com um cliente do Better Auth falso (`mock.module` em `lib/auth-client`): o HTML do build sem formulário, o visitante logado, a validação da família, a navegação única para a home do admin (um `?redirect=` é ignorado), a verificação de e-mail, o e-mail já usado e o token do reset. O `test/sign-out-button.test.tsx` cobre o "Sair": a chamada ao api, a ida para `/sign-in` e a falha que fica na página. O `test/auth-field-errors.test.ts` e o `test/password-reset-links.test.ts` cobrem as funções puras.
