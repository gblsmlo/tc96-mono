# @tc96/web

Site público, em Astro, com ilhas React: as páginas de auth e as telas de tasks. Roda em :3000.

```bash
bun run dev
```

## Estrutura

```
src/
  pages/        as rotas do Astro: um layout de documento e a página da feature; sem lógica
  layouts/      os layouts: auth-layout.astro e app-layout.astro (documentos), workspace-layout.tsx (a moldura das telas
                com sessão, que provê o store do workspace por contexto) e workspace-store.ts (zustand)
  features/     uma pasta por capacidade (auth, tasks, form-example), cada uma com pages/, components/, hooks/, lib/ e o
                index.ts, que exporta as páginas que as rotas montam
  hooks/        hooks que não conhecem capacidade
  config/       constants.ts (valores fixos e rotas), vocabulary.ts (as palavras das telas) e outra configuração estática
  components/   componentes sem capacidade, usados por duas ou mais features
  env.ts        a única leitura do ambiente
```

O que vai em cada pasta, e por quê, está em [`docs/ARCHITECTURE.md`](../../docs/ARCHITECTURE.md), seção 7.

## Telas de tasks

`/tasks` e `/tasks/detail?id=<id>` montam `TasksPage` e `TaskSinglePage` (`src/features/tasks`) dentro do `app-layout.astro`. Cada estado é uma página que envolve o `WorkspaceLayout`: `tasks-page` (a lista), `task-single-page` (uma task), `tasks-empty-page` (nenhuma ainda) e `task-error-page` (sem sessão, sem organização, task de outra organização, ou a api fora). A feature chama a api pelo Eden, com o cookie da sessão (`credentials: 'include'`).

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

`/sign-in`, `/sign-up`, `/forgot-password` e `/reset-password` (`src/features/auth`) montam os formulários de `@tc96/auth-forms`. As duas primeiras:

1. **Seguem o `?redirect=` com segurança.** O admin manda o visitante sem sessão para `/sign-in?redirect=<URL absoluta do admin>`. `useAuthRedirect` passa esse valor por `safeRedirect` de `@tc96/auth-actions`, a mesma regra que o admin usa no `returnTo`: só vale uma URL na origem de `PUBLIC_ADMIN_URL` (ou um caminho que começa com `/`), cujo `pathname`, decodificado até parar de mudar (no máximo 4 vezes), não comece com `//` nem tenha `\`. `//evil.example`, `https://evil.example`, `/\evil.example`, `/..//evil`, `/%2e%2e%2f%2fevil`, `/%252F%252Fevil`, `javascript:` e `data:` caem na home do admin. O destino aceito vai para o link da outra página (`/sign-up?redirect=…`), para não se perder no caminho.
2. **Mandam embora quem já está logado.** `useRedirectSignedIn(authClient, target)` de `@tc96/auth-hooks` devolve `true` enquanto a sessão é desconhecida ou enquanto um visitante logado está sendo enviado para `target`; nesse tempo a página mostra `Verificando sua sessão…` (`role="status"`) no lugar do formulário.
3. **Voltam para o destino depois do login** (`onSuccess={() => redirectTo(target)}`), sem o toast de sucesso (`notifySuccess={false}`), porque a navegação descarrega a página antes de ele aparecer.

### Verificação de e-mail e redefinição de senha (#71)

Com os senders do api ligados (AUTH-03), o cadastro não abre sessão até o e-mail ser confirmado, e a senha se redefine por um link enviado por e-mail. As páginas usam só o que a família de auth expõe (`SignUpForm`, `RequestPasswordResetForm`, `ResetPasswordForm`, `authFeedback`, `AUTH_ERROR_MESSAGES`); nenhum texto de erro e nenhuma chamada ao Better Auth ficam na web.

- **`/sign-up`** manda `callbackURL={target}`: o link de verificação cai onde a sessão cairia, o `?redirect=` seguro ou a home do admin. Quando o api cria a conta sem sessão (`onVerificationRequired`), a página troca o formulário pela tela de verificação (`components/check-email.tsx`), com o texto neutro da família (não revela se o e-mail já existe) e o link "Voltar para entrar", e o cabeçalho passa a ser "Confirme seu e-mail", o título do toast de verificação que o `SignUpForm` sempre mostra (os dois dizem o mesmo; desligar o toast pede uma opção na família, `notifyVerification`, ainda não existe). É um estado da página, não uma rota: nesse ramo nada navega (o `onSuccess` nunca roda), e uma `/check-email` aberta sem cadastro não teria o que dizer. A tela recebe o foco quando aparece, porque o formulário e o botão somem; como não é interativa, o foco dela não desenha contorno (um contorno transparente, que o modo de alto contraste ainda pinta). Não há "reenviar link": a família não expõe uma ação para `send-verification-email`, e a web não chama o Better Auth direto.
- **`/sign-in`** tem o link "Esqueceu a senha?" (`/forgot-password`, com o `?redirect=`). Um login de e-mail ainda não confirmado (`EMAIL_NOT_VERIFIED`) mostra o toast de falha da família, cuja mensagem pede para abrir o link enviado. Com `?reset=done` (vindo de `/reset-password`), mostra "Senha redefinida" acima do formulário e tira a flag da barra de endereço.
- **`/forgot-password`** usa `RequestPasswordResetForm` com `redirectTo` = `/reset-password` absoluto na origem da própria web (`window.location.origin`, lido no render e nunca renderizado). O formulário só aparece depois da hidratação (até lá, um status "Carregando…"): o `<form>` do HTML do build não tem `method`, e um Enter antes da hidratação faria um `GET` com o e-mail na URL. Depois do pedido, o cabeçalho vira "Confira seu e-mail" e a tela traz o texto neutro (a resposta é igual exista a conta ou não), "Voltar para entrar" e "Usar outro e-mail", que volta ao formulário com o foco no e-mail, para corrigir um erro de digitação e pedir de novo.
- **`/reset-password`** lê o `?token=` (ou o `?error=INVALID_TOKEN` que o api manda para um link vencido) num efeito, depois da hidratação, e o tira da barra de endereço com `history.replaceState`: o token fica só na memória do componente, nunca num link, num log ou na entrada do histórico. A página tem `<meta name="referrer" content="no-referrer">`. Sem token, com erro, ou quando o api recusa o token no envio (`INVALID_TOKEN`), mostra "Link inválido" com o link "Pedir um novo link". Com a nova senha salva, vai para `/sign-in?reset=done`.

O Better Auth confere a origem da página e as URLs que o cliente manda (`callbackURL` no cadastro, `redirectTo` no pedido de reset) contra os `trustedOrigins`. No deploy, o `ADMIN_URL` do api precisa ser o `PUBLIC_ADMIN_URL` da web, e o `WEB_URL` do api a origem da web; senão o cadastro falha com `INVALID_CALLBACK_URL` e o pedido de reset com `INVALID_REDIRECT_URL` ou `INVALID_ORIGIN` ("Fale com o suporte").

### Loop de redirect

A web decide "logado" pela sessão que o api devolve a ela, e o admin decide pela sessão que o seu SSR consegue ler. Se as duas discordam, o visitante fica pulando entre as duas: o admin manda para `/sign-in?redirect=…`, a web vê uma sessão e manda de volta para o admin, e assim por diante. Causas conhecidas:

- **Escopo do cookie.** Em subdomínios, sem `AUTH_COOKIE_DOMAIN` no api (o domínio pai), o cookie fica só no host do api: o navegador o manda nas chamadas da web ao api, mas o SSR do admin nunca o recebe (veja "Deploying on subdomains" no README do admin).
- **O admin recusa a sessão.** Se o admin passar a exigir mais que uma sessão válida (um papel, uma organização, um e-mail verificado) e responder com o redirect para o login em vez de um 403, quem tem sessão sem o requisito entra no loop.
- **`ADMIN_URL` do admin diferente de `PUBLIC_ADMIN_URL` da web.** O `?redirect=` vem de uma origem que a web recusa e cai na home do admin; não é loop, mas o visitante perde a página que pediu.

O conserto fica no admin ou no api, não aqui: o admin responde 403 (ou uma página de "sem acesso") para quem tem sessão sem o requisito, e o cookie precisa chegar ao SSR do admin. A web não tenta detectar o loop.

### Build e hidratação

O site é estático: o HTML de `/sign-in` sai do build, onde não há `window` nem sessão. Ali o `useSession` do Better Auth devolve o estado inicial (`isPending: true`), então o HTML traz só o status, nunca o formulário. Na hidratação, o React usa o mesmo snapshot inicial (`getServerSnapshot` do `useSyncExternalStore`), e o primeiro render no navegador bate com o HTML. Só depois a sessão chega: com sessão, o status fica até o redirect; sem sessão, o formulário aparece. O formulário nunca pisca para quem está logado.

Pelo mesmo motivo, o `useAuthRedirect` separa o que é renderizado do que não é: `target` é lido do navegador a cada render (no build, a home do admin), porque só vai para um efeito e para o `onSuccess`; o `carry` (o `?redirect=` do link do rodapé) é renderizado, então começa vazio, como no build, e é preenchido num efeito depois da hidratação.

## Testes

```bash
bun test
```

O `bunfig.toml` da web carrega os preloads `@tc96/test-kit/happy-dom` e `@tc96/test-kit/testing-library` (StrictMode). O `test/auth-pages.test.tsx` renderiza as duas páginas com um cliente de sessão falso (`mock.module` em `lib/auth-client`) e cobre sessão pendente, logado, deslogado, `?redirect=` válido e `?redirect=//evil.example`. Ele também faz o caminho do build: `renderToString` da página com o `useSession` de um cliente real do Better Auth (o HTML é o mesmo com e sem `?redirect=`, tem o status e nenhum formulário), depois `hydrateRoot` sem erro de hidratação (`console.error` e `onRecoverableError` vazios), e só então a sessão chega por `customFetchImpl` e o visitante vai para o `?redirect=`. O redirect do `useRedirectSignedIn` espera uma task, então o teste espera um `setTimeout(…, 0)` antes de contar as chamadas. O mesmo arquivo envia os formulários de verdade: o cadastro que pede verificação mostra "Confira seu e-mail" e nunca navega, e o login com `EMAIL_NOT_VERIFIED` mostra o toast da família.

O `test/password-reset-pages.test.tsx` cobre `/forgot-password` e `/reset-password`: o pedido com o `redirectTo` da web, a tela neutra, as falhas, o token lido da URL e tirado dela (uma vez, mesmo no StrictMode), o estado de link inválido e a ida para `/sign-in?reset=done`. Ele também faz o caminho do build e da hidratação, com um cliente real do Better Auth cujas requests passam por `customFetchImpl` e esperam o teste: o HTML é o mesmo com e sem `?token=`, não tem o token, e o token só sai no corpo do `POST /api/auth/reset-password`. Os testes não escrevem classes do Tailwind por extenso: o Tailwind da web também varre `apps/web/test`.
