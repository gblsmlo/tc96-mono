# @tc96/web

Site público, em Astro. Roda em :3000.

```bash
bun run dev
```

## Env

`src/env.ts` é o único arquivo de `src/**` que usa `import.meta.env` (o `test/env-boundary.test.ts` falha para qualquer outro, em `.ts`, `.tsx`, `.js`, `.jsx`, `.mts`, `.mjs`, `.cts`, `.cjs`, `.astro` e `.mdx`, escrito de qualquer jeito: por nome, por índice, desestruturado, com `?.` ou quebrado em linhas). As exceções são as flags do Astro e do Vite, que nenhum deploy configura: `.MODE`, `.DEV`, `.PROD`, `.SSR`, `.BASE_URL` e `.SITE`. Ele valida as duas variáveis com `createEnv(authClientEnv, …)` (`@tc96/env` e `@tc96/auth-schemas/env`) e exporta `env`; o resto do código importa `env`.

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

`/sign-in`, `/sign-up`, `/forgot-password` e `/reset-password` (`src/features/auth`) renderizam os blocos `Login6`, `Signup6`, `ForgotPassword6` e `ResetPassword6` de `@tc96/ui/blocks/application/auth/*` e falam com o Better Auth do api. `Login6`, `Signup6` e `ResetPassword6` vêm do `@tc96/cli` (`components.json` na raiz); `ForgotPassword6` foi escrito aqui, no mesmo formato, até o tc96-ui publicar o bloco:

- **Validação e chamadas vêm da família de auth.** `lib/auth-field-errors.ts` valida os valores do bloco com `@tc96/auth-schemas/validators`; as páginas chamam `signInWithEmail`, `signUpWithEmail` e `resetPassword` de `@tc96/auth-actions` sobre o cliente de `lib/auth-client.ts` (`createAuthClient` de `@tc96/auth-hooks`, em `PUBLIC_API_URL`). Os textos de erro são os da família.
- **`?redirect=` seguro.** `useAuthRedirect` passa o `?redirect=` por `safeRedirect`: só vale uma URL na origem de `PUBLIC_ADMIN_URL`; o resto cai na home do admin. O destino aceito vai para o link da outra página.
- **Quem já está logado sai.** Enquanto `useRedirectSignedIn` devolve `true` (sessão desconhecida ou visitante logado a caminho de `target`), `/sign-in` e `/sign-up` mostram `Verificando sua sessão…` (`role="status"`) no lugar do formulário. Por isso o HTML do build nunca tem `<form>`.
- **`/sign-up`** manda `callbackURL` = `target`. Quando o api cria a conta sem sessão (verificação de e-mail), a página mostra "Confirme seu e-mail" e não navega. Um e-mail já usado aparece no campo de e-mail.
- **`/forgot-password`** pede o link com `redirectTo` = `/reset-password` absoluto na origem da web e mostra "Confira seu e-mail" com o texto neutro (igual exista a conta ou não), com "Usar outro e-mail" para voltar ao formulário. A rota usa `client:only="react"`, então o HTML do build não tem formulário.
- **`/reset-password`** lê o `?token=` num efeito, depois da hidratação, e o tira da barra de endereço com `history.replaceState`; a página tem `<meta name="referrer" content="no-referrer">`. Sem token, mostra "Este link é inválido ou expirou." Com a nova senha salva, vai para `/sign-in`.

## Testes

```bash
bun test
```

O `bunfig.toml` da web carrega os preloads `@tc96/test-kit/happy-dom` e `@tc96/test-kit/testing-library` (StrictMode). O `test/auth-pages.test.tsx` renderiza as três páginas com um cliente do Better Auth falso (`mock.module` em `lib/auth-client`): o HTML do build sem formulário, o visitante logado, a validação da família, o `?redirect=`, a verificação de e-mail, o e-mail já usado e o token do reset. O `test/auth-field-errors.test.ts`, o `test/auth-redirect.test.ts` e o `test/password-reset-links.test.ts` cobrem as funções puras.
