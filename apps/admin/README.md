# @tc96/admin

TanStack Start, organizado por capacidade, com a sidebar flutuante do `@tc96/ui` (`AppShellFloatingSidebar`) em volta das telas. Lê os usuários e as tasks do api por Eden, sempre de dentro de server functions, para que o endereço do api nunca chegue ao navegador. Toda tela pede sessão: sem ela, o admin manda o visitante para o `/sign-in` da web, que volta para a página pedida depois do login.

O que vai em cada pasta, e por quê, está em [`docs/architecture/overview.md`](../../docs/architecture/overview.md), seção 7.

## Estrutura

```
src/
  routes/
    __root.tsx              o documento
    _authed/
      route.tsx             a rota privada: beforeLoad é o authedGuard e o organizationGuard; monta o AdminShell com a organização ativa e a troca, useSignOut e SignOutAlert, e SessionErrorPage como errorComponent
      onboarding/
        index.tsx           a tela que cria a primeira organização: quem não tem organização cai nela, de qualquer página privada
      index.tsx             redireciona para a página guardada, ou /tasks
      users/                a área de configurações ("Membros"): a sidebar mostra a navegação de configurações
        index.tsx           põe a lista no cache e monta UsersRoutePage
        $id.tsx             põe o usuário no cache e monta UserRoutePage
      members/
        index.tsx           ("Papéis") põe os membros no cache e monta MembersRoutePage
      invitations/
        index.tsx           ("Convites") põe os convites no cache e monta InvitationsRoutePage
      workspaces/
        index.tsx           ("Workspaces") põe os workspaces da organização ativa no cache e monta WorkspacesRoutePage
      platform/
        index.tsx           ("Plataforma") põe as pessoas de todas as organizações no cache e monta PlatformRoutePage
      tasks/
        index.tsx           põe a lista no cache e monta TasksRoutePage
        $id.tsx             põe a task no cache e monta TaskRoutePage
  layouts/
    admin-shell.tsx         a moldura entre as telas: AppShellFloatingSidebar com as seções, o menu da conta (Configurações, Sair) e, sob uma seção de configurações, a navegação de configurações
    page-layout.tsx    o PageLayout do @tc96/ui com as palavras do admin: título, aviso e o store por contexto
  config/
    constants.ts            FIRST_PAGE: a busca com que uma lista abre; ONBOARDING_PATH
    navigation.ts           NAVIGATION (Tasks, Documentos), SETTINGS_NAVIGATION (Membros, Papéis, Convites) e SETTINGS_BACK
    vocabulary.ts           as palavras que layouts e features dividem: o shell, a navegação, o acesso negado
  server/
    env.ts                  serverEnv(): API_URL, WEB_URL, ADMIN_URL e RETURN_TO_COOKIE_NAME, validados por createEnv; só no servidor
    upstream.ts             upstreamFetch: o fetch ao api com timeout de 10 s (UPSTREAM_TIMEOUT_MS) e a falha dele como UpstreamError; toda chamada ao api passa por ele
  features/
    core/
      api/                  api-client.ts (treaty<App do api> sobre o upstreamFetch, só no servidor), auth-api.ts (o client tipado do Better Auth, `createAuthClient` com os plugins de organização, times e admin, para as rotas /api/auth/*: os tipos vêm do Better Auth, com o cookie e o Origin do navegador, só no servidor), forbidden.ts (o 403 como Forbidden e o leitor isForbidden)
      components/           no-permission: o conteúdo de um 403
      index.ts              a porta: o client do api, o 403 e o NoPermission, para as outras features
    auth/                   a capacidade auth inteira: a sessão, a organização, os workspaces e a plataforma (Better Auth)
      functions/
        auth.functions.ts   getSessionFn (a sessão para o beforeLoad; no-store), takeReturnToFn, signOutFn: as server functions
        auth.server.ts      readSession (GET /me com o cookie do visitante), signOutOnApi, e o que lê o pedido e põe os headers da resposta
        organization.*      organization.functions.ts (as server functions), organization.server.ts (as rotas de organização do Better Auth: listar, criar, ativar, convidar, cancelar, membros, papel, remover)
        workspaces.*        workspaces.functions.ts, workspaces.server.ts (as rotas de team do Better Auth: listar, criar, renomear, apagar, pôr e tirar membros, sempre com a organização ativa como texto)
        platform.*          platform.functions.ts, platform.server.ts (as rotas do plugin admin do Better Auth: listar pessoas, banir, desbanir)
      hooks/
        use-sign-out.ts     useSignOut: o estado de sair (idle, pending, failed) e signOutAndLeave (signOutFn, depois a URL de login)
        use-switch-organization.ts troca a ativa e invalida o router
      lib/
        require-session.ts  a decisão da guarda: sem usuário, redirect para a URL de login; com usuário, o contexto da rota
        leave-for-home.ts   a decisão da guarda da raiz: a página guardada, ou /tasks
        return-to.server.ts o cookie da página pedida e absoluteReturnTo, a regra do destino sobre ADMIN_URL
        organization-*      organization-state (a decisão da guarda), organization-members, organization-write, queries e mutations; pending-invitations (o tipo da tela)
        workspaces-*        workspaces-view (os tipos da tela), queries e mutations
        platform-*          platform-users (os tipos da tela e o estado recusado), queries e mutations
      components/
        sign-out-alert.tsx  o aviso de que "Sair" falhou, no cabeçalho do AdminShell
                            organization-create-form, invite-member-form, invitations-list, members-list;
                            workspace-create-form, workspace-card (um workspace, com os controles que o papel permite);
                            platform-users-list
      route/
        session-guard.ts    authedGuard e homeGuard: o beforeLoad que lê o servidor e passa a resposta à decisão de lib/
                            organization-guard (o beforeLoad), invitations-route-page, members-route-page,
                            workspaces-route-page, platform-route-page
      pages/
        session-error-page.tsx o error boundary de _authed: a sessão não pôde ser lida, com "Tentar de novo"
                            onboarding-page, invitations-page, members-page, organization-error-page;
                            workspaces-page, workspaces-error-page;
                            platform-users-page, platform-error-page ("Sem permissão" para quem não é admin da
                            plataforma, qualquer que seja o papel na organização)
      vocabulary.ts         authVocabulary, organizationVocabulary, workspacesVocabulary, platformVocabulary
      index.ts              a porta: o que as rotas montam e chamam
    users/
      functions/            users.functions.ts (listUsersFn, getUserFn, updateUserFn), users.server.ts (as chamadas ao api)
      lib/                  user-id, users-queries, users-mutations: as opções de query e de mutation
      components/           users-list, user-edit-form
      route/                search, users-route-page, user-route-page: o que o arquivo de rota encaixa
      pages/                users-page, user-single-page, user-error-page
      vocabulary.ts         usersVocabulary: as palavras das telas de users
      index.ts              a porta: as páginas de rota, a busca, a página de erro e as queries
    tasks/
      functions/            tasks.functions.ts (listTasksFn, getTaskFn, createTaskFn, updateTaskFn), tasks.server.ts (as chamadas ao api)
      lib/                  task-id, tasks-queries, tasks-mutations: as opções de query e de mutation; tasks-collection: o
                            tasksDefinition do block Tasks cortado com extendCollection para o que uma task tem
      components/           tasks-view (o block Tasks do @tc96/ui, instalado com o @tc96/cli, em lista e kanban, com a action bar da seleção), task-create-dialog (o RecordDialog), task-preview (o RecordPreview com RecordGroup), task-completed-toggle
      route/                search, tasks-route-page, task-route-page: o que o arquivo de rota encaixa
      pages/                tasks-page, task-single-page, task-error-page
      vocabulary.ts         tasksVocabulary: as palavras das telas de tasks e os textos do block Tasks que dizem "task"
      index.ts              a porta: as páginas de rota, a busca, a página de erro e as queries
  router.tsx
```

- **A rota só carrega e monta.** O loader chama a server function, e o componente da rota monta a página da feature com o que veio. A página de rota (`route/`) lê o cache e passa props à página do estado (`pages/`), que escolhe o estado (lista, uma, erro) e envolve o `PageLayout`, que é o `PageMain` do `@tc96/ui`: o título, a descrição e as ações no cabeçalho, e o conteúdo rolando embaixo, como nos templates do tc96. Uma organização sem task vê o estado vazio do próprio block Tasks.
- **`functions/` separa os ambientes.** `<c>.functions.ts` guarda só as server functions (`createServerFn`): validam a entrada e chamam `<c>.server.ts`, que fala com o `apps/api` pelo Eden, traduz a resposta (um 403 vira `Forbidden`, um 404 vira `null` ou `'not-found'`) e lê o pedido ou põe um header da resposta. Componentes e hooks chegam ao servidor só pelas opções de `lib/<c>-queries.ts` e `lib/<c>-mutations.ts`, nunca por um `.server.ts`.
- **A rota importa a feature só pela porta** (`index.ts`); o `bun run lint` recusa um import fundo.
- **As palavras de uma capacidade vêm do `vocabulary.ts` da feature** (`tasksVocabulary`, `usersVocabulary`, `authVocabulary`), interno a ela e fora do `index.ts`; o `src/config/vocabulary.ts` guarda só as que layouts e features dividem (o shell, a navegação, o acesso negado). A busca de uma lista vem de `config/constants.ts`.
- **Os tipos vêm de dois lugares, sem nenhum escrito à mão:**
  - as respostas, do `type App` do api;
  - os de usuário e de task, de `@tc96/users/contract` e `@tc96/tasks/contract`.
- **O client do api fica em `features/core`**, com o leitor do 403 e o `NoPermission`, e as outras features o importam pela porta de core.
- **O env é só do servidor.** `serverEnv()` e `createApiClient` são `createServerOnlyFn`: o compilador do Start troca o corpo deles por um stub no bundle do navegador, então nem a leitura do `API_URL`/`WEB_URL`/`ADMIN_URL` nem os valores chegam ao cliente. Nada no `src/` lê `process.env` direto. O barrel de `features/auth` reexporta os handlers do servidor; quem os tira do bundle do navegador é o compilador do Start com o tree-shaking, e o `test/build.test.ts` procura esses nomes em `.output/public` para provar.

## A sessão

1. O visitante entra na web (`/sign-in`), que fala direto com o api. O Better Auth grava o cookie de sessão no host do api (ou no domínio pai, com `AUTH_COOKIE_DOMAIN`; veja abaixo).
2. Uma rota de `_authed/` roda o `beforeLoad` do layout: a server function `getSessionFn` chama `fetchSessionUser` (`GET /me` do api) com o cookie do visitante. Na primeira carga isso roda no SSR; nas navegações, por RPC, no servidor do admin.
3. Sem sessão (401), `requireSession` lança `redirect({ href })` para `loginUrl(WEB_URL)`: `/sign-in`, sem nada da página pedida na URL. A página pedida fica num cookie do próprio admin, cujo nome vem de `RETURN_TO_COOKIE_NAME` (`HttpOnly`, `SameSite=Lax`, `Secure` em https, 10 minutos), que o `getSessionFn` grava (`src/features/auth/lib/return-to.server.ts`); assim ela não aparece no histórico, nos logs de acesso nem no `Referer`. O valor é montado no servidor só com o caminho da página, sobre a origem configurada em `ADMIN_URL`; o `Host` e os `X-Forwarded-*` do pedido, que o cliente controla, nunca entram nele. Um caminho que pode ser lido como outro host vira a home do admin (`ADMIN_URL/`): `//evil`, `/\evil`, caractere de controle, `/..//evil` (que normaliza para `//evil`) e o mesmo em percent-encoding, uma ou mais vezes (`/%2F%2Fevil`, `/%2e%2e%2f%2fevil`, `/%252F%252Fevil`): o caminho é decodificado até parar de mudar (no máximo 4 vezes) e cada forma precisa resolver na origem do admin, com `pathname` sem `//` no início e sem `\`. Um caminho com mais de 2048 caracteres também vira a home. Depois do login, a web manda sempre para a home do admin; a rota `_authed/index.tsx` chama `takeReturnToFn`, que lê o cookie uma vez, passa o valor de novo por `safeRedirect` (o cookie também é entrada do cliente), apaga o cookie e volta para a página guardada, ou vai para `/tasks` sem ela. A regra tem uma fonte só, `safeRedirect` de `@tc96/auth-actions`.
4. Com sessão, o contexto da rota recebe `{ user, signInUrl }`, e cada server function chama o api com `createApiClient()`, que repassa o mesmo cookie. As rotas de `/users` do api pedem a permissão `user:<ação>` na organização ativa da sessão (AUTHZ-01), que `owner` e `admin` têm e `member` não, e só alcançam os membros dessa organização (um usuário de outra responde 404, como um que não existe). Um 403 do api não é erro: `listUsersFn`, `getUserFn` e `updateUserFn` o devolvem como `Forbidden`, com o motivo lido do campo `reason` do Problem Details (`no-organization`, `missing-permission`, ou `unknown` para um corpo que o admin não conhece, `null` incluído), nunca do texto do `detail`. A tela mostra **Sem permissão** dentro do `<main>`, com o `<h1>`, o motivo e o que fazer, como `role="status"` (é o conteúdo da página, não um alerta). **Verificar de novo** (`router.invalidate()`) aparece só para quem não tem organização: depois de aceitar um convite, recarregar resolve. Um papel só muda por ato de outra pessoa, e uma sessão antiga (de antes desta versão, ou que perdeu a organização ativa) volta a funcionar saindo e entrando de novo, o que a tela diz. No formulário de edição, cada resultado aparece com `role="alert"`: o usuário que saiu da organização (404), sem permissão (403), e qualquer outra falha, por um `try/catch` no envio. O e-mail aparece só como texto, com a nota "O e-mail só pode ser trocado pela própria pessoa.": o `PATCH /users/:id` não aceita e-mail (lacuna L3b da AUTHZ-01), e a própria pessoa o troca pelo `changeEmail` do Better Auth, com verificação (ligado pela #71; a tela dela é um passo seguinte). Quem não tem organização não vê essa tela: a guarda o manda ao onboarding.
5. Qualquer outra falha do api (500, rede, mais de 10 s sem resposta) vai para o `errorComponent` do layout, sem redirecionar, com um botão **Tentar de novo** (`reset()` e `router.invalidate()`). A resposta do `getSessionFn` sai com `Cache-Control: no-store`.
6. **Sair:** o botão chama a server function `signOutFn`. O servidor do admin faz `POST /api/auth/sign-out` no api com os cabeçalhos do visitante (`signOutOnApi`, pelo `proxyAuthRequest`), devolve ao navegador o `Set-Cookie` que apaga a sessão, e o navegador vai para a URL de login. O admin não tem rota `/api/auth/*`: o navegador só fala com as server functions dele. Voltando da web pelo histórico (bfcache), o botão volta ao estado inicial no `pageshow`.
7. **Toda página fica em `routes/_authed/`.** O `test/routes.test.ts` falha para um arquivo de rota fora de `_authed/`, `api/` e `__root.tsx`, e para um nome na forma plana (`tasks.index.tsx`, ou `_authed.tsx` ao lado de `_authed/`): cada nível é uma pasta, o layout dela é `route.tsx`; uma página pública entra na lista `PUBLIC` dele, com o motivo.

O api precisa confiar na origem do admin (`ADMIN_URL` no `.env` do api), porque o `signOutFn` repassa o `Origin` do navegador e o Better Auth recusa um `POST` com cookie vindo de origem desconhecida.

## Deploying on subdomains

Em produção, web, admin e api ficam em subdomínios de um mesmo domínio pai, por exemplo `web.example.com`, `admin.example.com` e `api.example.com`. O cookie de sessão é gravado pelo api quando a web faz login; por padrão ele é host-only (`api.example.com`), e o SSR do admin nunca o recebe. Para compartilhá-lo:

| Onde | Variável | Valor |
| --- | --- | --- |
| api | `AUTH_COOKIE_DOMAIN` | `example.com`: o `createAuth` liga o `crossSubDomainCookies` do Better Auth, e o cookie sai com `Domain=example.com` |
| api | `WEB_URL` | `https://web.example.com`: CORS e `trustedOrigins` do Better Auth, para o login da web |
| api | `ADMIN_URL` | `https://admin.example.com`: também em `trustedOrigins`, para o sign-out pelo proxy do admin |
| api | `BETTER_AUTH_URL` | `https://api.example.com` (com `https`, o cookie vira `__Secure-better-auth.session_token`, com `Secure`) |
| api | `AUTH_IP_ADDRESS_HEADERS` | o cabeçalho com o IP do cliente que o proxy confiável na frente do api define (`x-real-ip`, `cf-connecting-ip`): o rate limit do Better Auth separa um balde por cliente. Nunca com o api exposto direto, que deixaria o cliente forjá-lo (veja o README do api) |
| admin | `API_URL` | o endereço do api visto pelo servidor do admin (pode ser interno, como `http://api:3001`) |
| admin | `WEB_URL` | `https://web.example.com`: para onde a guarda manda quem não tem sessão |
| admin | `ADMIN_URL` | `https://admin.example.com`: a origem pública do admin, para onde o login volta (nunca o `Host` do pedido) |
| admin | `RETURN_TO_COOKIE_NAME` | `acme_return_to`: o nome do cookie que guarda a página pedida durante o login. Obrigatório, só letras, dígitos, `_` e `-`, até 64 caracteres. Cada projeto nascido do template usa o seu: o cookie ignora a porta e, com `Domain` compartilhado, o subdomínio, então dois apps com o mesmo nome leriam a página um do outro |

Em desenvolvimento e no `docker compose`, deixe `AUTH_COOKIE_DOMAIN` sem valor: tudo roda em `localhost`, e o cookie, que ignora a porta, chega ao admin sem domínio.

## Rodando

```bash
cp .env.example .env     # API_URL, WEB_URL, ADMIN_URL, RETURN_TO_COOKIE_NAME (troque pelo nome do projeto)
bun run dev              # :4000
bun test                 # a guarda, a sessão, o proxy, o sign-out, as rotas e o client do api, com fetch falso; mais o build e a busca no bundle do navegador
bun run build && bun run start
```

Os testes leem `API_URL`, `WEB_URL`, `ADMIN_URL` e `RETURN_TO_COOKIE_NAME` do `.env.test` (versionado), nunca do `.env` de quem roda. O código que lê o pedido (`getRequestHeader('cookie')`) roda dentro de um pedido de verdade do Start, pelo `inRequest` de `test/start-request.ts` (sobre o `createServerEntry`).
