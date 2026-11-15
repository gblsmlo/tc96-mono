# @tc96/admin

TanStack Start em Feature-Based Architecture. Lê os usuários do api por Eden, sempre de dentro de server functions, para que o endereço do api nunca chegue ao navegador. Toda tela pede sessão: sem ela, o admin manda o visitante para o `/sign-in` da web, que volta para a página pedida depois do login.

## Estrutura

```
src/
  routes/
    __root.tsx              o documento
    _authed.tsx             o layout privado: beforeLoad lê a sessão e chama requireSession; cabeçalho com o usuário e o botão Sair
    _authed/
      index.tsx             redireciona para /users
      users.index.tsx       a lista: valida a busca, carrega, compõe
      users.$id.tsx         o detalhe: carrega, 404 vira tela de não encontrado
    api/auth/$.ts           rota de servidor: /api/auth/* repassado ao Better Auth do api (proxyToApi)
  server/
    env.ts                  serverEnv(): API_URL e WEB_URL, validados por createEnv; só no servidor
  features/
    auth/
      api/
        auth-proxy.ts       proxyToApi: o proxyAuthRequest do @tc96/auth-actions/server com o API_URL
        get-session.ts      server function: o usuário do GET /me do api com o cookie do visitante, e a URL de login
      components/
        sign-out-button.tsx o botão Sair
      require-session.ts    a guarda: sem usuário, redirect para a URL de login; com usuário, o contexto da rota
      sign-out.ts           signOutAndLeave: signOutThroughProxy e depois a URL de login
      index.ts              a API pública da feature (REACT-ARCH-02)
    users/
      api/
        api-client.ts       treaty<App do api>(API_URL) com o cookie do visitante; só no servidor
        list-users.ts       server function: valida com listUsersQuery, chama o api
        get-user.ts         server function: o usuário, ou null no 404
      components/
        users-list.tsx      uma página de usuários, com paginação
        user-edit-form.tsx  o formulário de edição
      index.ts              a API pública da feature (REACT-ARCH-02)
  router.tsx
```

- **A rota compõe e carrega** (`REACT-ARCH-09`). Os componentes recebem os dados prontos.
- **A rota importa a feature só pelo barrel** (`index.ts`, `REACT-ARCH-05`, a regra B15 do `@tc96/boundaries`).
- **Os tipos vêm de dois lugares, sem nenhum escrito à mão:**
  - as respostas, do `type App` do api;
  - os de usuário, de `@tc96/users/contract`, sempre com `import type`.
- **O client do api fica na feature** enquanto ela for a única a usá-lo. Na terceira feature que precisar dele, vai para `features/core/api` (`REACT-ARCH-08`).
- **O env é só do servidor.** `serverEnv()` e `createApiClient` são `createServerOnlyFn`: o compilador do Start troca o corpo deles por um stub no bundle do navegador, então nem a leitura do `API_URL`/`WEB_URL` nem os valores chegam ao cliente. Nada no `src/` lê `process.env` direto.

## A sessão

1. O visitante entra na web (`/sign-in`), que fala direto com o api. O Better Auth grava o cookie de sessão no host do api (ou no domínio pai, com `AUTH_COOKIE_DOMAIN`; veja abaixo).
2. Uma rota de `_authed/` roda o `beforeLoad` do layout: a server function `getSessionFn` chama `fetchSessionUser` (`GET /me` do api) com o cookie do visitante. Na primeira carga isso roda no SSR; nas navegações, por RPC, no servidor do admin.
3. Sem sessão (401), `requireSession` lança `redirect({ href })` para `loginUrl(WEB_URL, { returnTo })`: `/sign-in?redirect=<URL absoluta da página pedida>`. O `returnTo` é montado no servidor sobre a origem do admin; um caminho que resolveria para outro host volta para a home do admin.
4. Com sessão, o contexto da rota recebe `{ user, signInUrl }`, e cada server function chama o api com `createApiClient()`, que repassa o mesmo cookie (as rotas de `/users` do api pedem sessão).
5. Qualquer outra falha do api (500, rede) vai para o `errorComponent` do layout, sem redirecionar.
6. **Sair:** o botão faz `POST /api/auth/sign-out` no próprio admin (`signOutThroughProxy`); a rota `api/auth/$.ts` repassa ao api com `proxyAuthRequest`, o `Set-Cookie` que apaga a sessão volta na origem do admin, e o navegador vai para a URL de login.

O api precisa confiar na origem do admin (`ADMIN_URL` no `.env` do api), porque o proxy repassa o `Origin` do navegador e o Better Auth recusa um `POST` com cookie vindo de origem desconhecida.

## Deploying on subdomains

Em produção, web, admin e api ficam em subdomínios de um mesmo domínio pai, por exemplo `web.example.com`, `admin.example.com` e `api.example.com`. O cookie de sessão é gravado pelo api quando a web faz login; por padrão ele é host-only (`api.example.com`), e o SSR do admin nunca o recebe. Para compartilhá-lo:

| Onde | Variável | Valor |
| --- | --- | --- |
| api | `AUTH_COOKIE_DOMAIN` | `example.com`: o `createAuth` liga o `crossSubDomainCookies` do Better Auth, e o cookie sai com `Domain=example.com` |
| api | `WEB_URL` | `https://web.example.com`: CORS e `trustedOrigins` do Better Auth, para o login da web |
| api | `ADMIN_URL` | `https://admin.example.com`: também em `trustedOrigins`, para o sign-out pelo proxy do admin |
| api | `BETTER_AUTH_URL` | `https://api.example.com` (com `https`, o cookie vira `__Secure-better-auth.session_token`, com `Secure`) |
| admin | `API_URL` | o endereço do api visto pelo servidor do admin (pode ser interno, como `http://api:3001`) |
| admin | `WEB_URL` | `https://web.example.com`: para onde a guarda manda quem não tem sessão |

Em desenvolvimento e no `docker compose`, deixe `AUTH_COOKIE_DOMAIN` sem valor: tudo roda em `localhost`, e o cookie, que ignora a porta, chega ao admin sem domínio.

## Rodando

```bash
cp .env.example .env     # API_URL, WEB_URL
bun run dev              # :4000
bun test                 # a guarda, a sessão, o proxy, o sign-out e o client do api, com fetch falso; mais o build
bun run build && bun run start
```

Os testes leem `API_URL` e `WEB_URL` do `.env.test` (versionado), nunca do `.env` de quem roda.
