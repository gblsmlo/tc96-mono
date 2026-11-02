# @tc96/api

Os pacotes de domínio atrás de HTTP. Hoje, o CRUD de usuários e a autenticação (Better Auth). Organizado por feature, como a [boa prática do Elysia](https://elysiajs.com/essential/best-practice.html) recomenda.

## Estrutura

```
src/
  index.ts                raiz de composição: lê o env, abre o banco com createDb, cria o auth com createAuth, injeta
  app.ts                  createApiApp({ db, auth }): erros, health, auth, módulos; export type App
  env.ts                  DATABASE_URL, PORT, BETTER_AUTH_SECRET e BETTER_AUTH_URL, validados no boot
  modules/
    me/
      index.ts            GET /me: o usuário da sessão, lido de users
    users/
      index.ts            controller: só as rotas
      service.ts          service: as funções do pacote users
      model.ts            model: os schemas do pacote users, mais o parâmetro de rota
  utils/
    problem/index.ts      Problem Details (RFC 9457)
    auth/index.ts         o handler do Better Auth em /api/auth/* e a macro `auth`
test/
  users.test.ts           o app inteiro na memória, sobre o createTestDb do @tc96/database, chamado por Eden
  auth.test.ts            cadastro, login, /me e o 401
  test-auth.ts            createTestAuth(db): o Better Auth com opções fixas, sem ler o .env
  build.test.ts           o build gera o dist/index.js que o start e o Dockerfile rodam
```

| Peça | Papel no Elysia | Conhece Elysia? |
| --- | --- | --- |
| `modules/users/index.ts` | controller: rota, validação, status | sim |
| `modules/users/service.ts` | service: as funções do pacote | não |
| `modules/users/model.ts` | model: os schemas do pacote | não |

O service e o model escrevem pouco ou nada, porque o pacote já tem as funções e os schemas. Uma regra de uso que só o api tenha, como combinar dois pacotes, seria escrito no `service.ts`, no formato `(db, input)`.

## Rotas

| Rota | Sucesso | Falhas |
| --- | --- | --- |
| `GET /users?limit&offset` | 200 `{ items, total, hasMore }` | 422 |
| `GET /users/:id` | 200 | 404 · 422 |
| `PATCH /users/:id` | 200 | 404 · 409 · 422 (inclusive `{}`) |
| `DELETE /users/:id` | 204 | 404 · 422 |
| `GET /me` | 200, o usuário da sessão | 401 |
| `GET /health` | 200 | |
| `/api/auth/*` | as rotas do Better Auth (`sign-up/email`, `sign-in/email`, `sign-out`, `get-session`, ...) | as dele |

Não há `POST /users`: um usuário nasce no `sign-up/email` do Better Auth, que grava a linha de `users` e a conta (`accounts`) para entrar. Um `PATCH` que troca o e-mail zera `emailVerified`.

Toda falha sai como Problem Details (`application/problem+json`), com uma exceção registrada: as respostas de `/api/auth/*` são do Better Auth e mantêm o formato dele, sem embrulho. São dois formatos: os caminhos de organização que o api fecha (`disabledPaths`) respondem 404 em texto simples, e os erros 400/403 do Better Auth saem como `{ message, code }`. Toda rota desconhecida fora de `/api/auth/*` continua sendo um 404 Problem Details. Toda resposta de usuário passa pelo `userResponse`, então só os campos dele saem.

Ordem das respostas em toda rota com `auth: true` ou `workspace: true` (negar por padrão): sem sessão, 401, mesmo com o corpo malformado; com sessão cujo acesso não é `ready`, 403 `forbidden`, qualquer que seja a entrada; só então 422 para entrada inválida. Um id acima de 2 147 483 647 (`MAX_ID`, de `@tc96/shared/contract/query`) é 422, nunca 500. As rotas `POST /documents` e `POST /documents/:id/confirm` só leem corpo JSON: qualquer outro `content-type` é 400.

### Endereço do cliente

O limite de taxa do Better Auth conta por endereço, lido do cabeçalho `x-tc96-client-ip` (e de nenhum outro). Atrás do servidor do admin, todo navegador chega ao api pelo endereço do admin, então o admin repassa o endereço do navegador nesse cabeçalho, junto com `x-tc96-proxy-secret` igual ao `AUTH_PROXY_SECRET` do api. O api só confia no cabeçalho em `/api/auth/*` com o segredo certo (e um endereço IP válido); em qualquer outra situação o troca pelo endereço de quem abriu a conexão. Sem `AUTH_PROXY_SECRET`, o endereço repassado nunca é confiado. A confiança é de um salto: quantos proxies um balanceador confia fica fora desta entrega.

## Autenticação

Seguindo a [integração do Elysia](https://elysiajs.com/integrations/better-auth): o `authPlugin(auth)` registra o handler e uma macro `auth`. Uma rota protegida declara `auth: true` e recebe `user` e `session`, ou responde 401:

```ts
.get('/me', ({ user }) => ..., { auth: true, response: { 200: ..., 401: problemSchema } })
```

- O handler fica só em `/api/auth/*`, não em `.mount(auth.handler)`: sem caminho, o mount toma `/*`, e o 404 das rotas desconhecidas deixaria de ser Problem Details. Com caminho, o mount corta o prefixo e o Better Auth não acha o `basePath`.
- O `user` da macro é o do Better Auth, com id em string. Para devolver um usuário, leia `users` pelo `Number(user.id)`, como o `/me` faz, e o `userResponse` decide o que sai.
- O `/users` ainda não pede sessão: o admin chama a api pelo servidor e ainda não tem login.

## Rodando

```bash
cp .env.example .env
bun run dev             # :3000
bun test                # em PGlite, mais o teste do build
bun run build           # dist/index.js, com as dependências dentro
bun run start           # serve dist/
```

O banco (tabelas, migrations, seed) é do `@tc96/database`: `bun run db:migrate` e `bun run db:seed` rodam da raiz. Em deploy, a imagem de migração roda antes da api.
