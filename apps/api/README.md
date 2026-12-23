# @tc96/api

Os pacotes de domínio atrás de HTTP. Hoje, o CRUD de usuários, as tasks da organização e a autenticação (Better Auth). Organizado por capacidade: uma pasta em `features/` por pacote de domínio, o mesmo nome de pasta do admin e da web, e dentro dela as rotas do Elysia e o mapa de recusas. O `app.ts` é a raiz de composição: monta os stores de `@tc96/database/stores` sobre o banco que o `index.ts` abriu, monta com eles os casos de uso de cada pacote de domínio e entrega os casos de uso às rotas.

## Estrutura

```
src/
  index.ts                raiz de composição: lê o env, cria o logger com createLogger, abre o banco com createDb, escolhe
                          os senders de e-mail, cria o auth com createAuth, injeta
  app.ts                  createApiApp({ db, auth, allowedOrigins, log }): monta createUserStore(db, createMembershipStore) e
                          createTaskStore(db), e os casos de uso sobre eles;
                          crossOriginPolicy na frente de toda rota; erros, health, auth, módulos; export type App
  env.ts                  DATABASE_URL, PORT, o authEnv do @tc96/auth-config (BETTER_AUTH_SECRET, BETTER_AUTH_URL, WEB_URL), ADMIN_URL (obrigatório), AUTH_COOKIE_DOMAIN, AUTH_IP_ADDRESS_HEADERS, NODE_ENV, LOG_LEVEL e MAIL_OUTBOX_FILE, validados no boot
  auth-options.ts         allowedOriginsFrom(env): as origens da web e do admin; authOptionsFrom(env): as opções do
                          createAuth (secret, baseURL, trustedOrigins, cookieDomain, ipAddressHeaders); composeAuth(db, env, log, mail?): o createAuth com os senders e os avisos de boot
  auth-mailer.ts          devMailer(env, log): o mailer de desenvolvimento do auth, que escreve os links no log; em produção, lança
  features/
    users/
      users.routes.ts     só as rotas, GET /me incluído; recebe os UsersUseCases montados no app.ts
      users.model.ts      os schemas do pacote users, mais o parâmetro de rota
      users.refusals.ts   usersProblem: um status e um Problem Details por recusa
      index.ts            a porta da feature: usersRoutes e UsersModel
    tasks/
      tasks.routes.ts     só as rotas; recebe os TasksUseCases montados no app.ts
      tasks.model.ts      os schemas do pacote tasks, mais o parâmetro de rota
      tasks.refusals.ts   tasksProblem: um status e um Problem Details por recusa
      index.ts            a porta da feature: tasksRoutes e TasksModel
  utils/
    openapi/index.ts      apiDocs(): o plugin @elysia/openapi (GET /openapi e /openapi/json), as tags, o cookie de sessão
                          como esquema de segurança e a conversão de Date e do 204 para JSON Schema
    problem/index.ts      Problem Details (RFC 9457)
test/
  users.test.ts           o app inteiro em processo, sobre o createTestDb do @tc96/database, chamado por Eden com sessão
  tasks.test.ts           as rotas de tasks pelos três papéis e por duas organizações (TASKS-01)
  auth.test.ts            cadastro, login, /me e o 401
  sign-up.test.ts         o cadastro com os senders: o e-mail normalizado, a senha de 8 a 128, nenhuma sessão até o link, o
                          link que abre a sessão, o e-mail já cadastrado e os campos inválidos que não dizem mais que um novo
  sign-in.test.ts         o login com os senders: o cookie e o GET /me, uma recusa só para e-mail desconhecido e senha
                          errada, e a 6ª tentativa depois de 5 falhas de um e-mail (429 TOO_MANY_ATTEMPTS)
  password-reset.test.ts  a redefinição: o pedido que não diz se a conta existe, o link de 30 minutos do qual só o mais novo
                          vale, as sessões encerradas sem abrir nenhuma, e as recusas de link e de senha
  route-inventory.test.ts toda rota fora da lista pública responde 401 sem cookie; toda rota, pública ou não, e uma rota
                          criada depois do app, responde 403 FORBIDDEN_ORIGIN a uma mudança de outra origem
  cross-origin.test.ts    o CORS só para a web e o admin, e a mudança de outra origem recusada sem mudar nada (cadastro,
                          login, sign-out, tasks, users), antes da sessão e da validação, com NODE_ENV=test
  openapi.test.ts         o documento lista as rotas, os status de cada uma e o cookie de sessão; /openapi responde sem sessão
  account-takeover.test.ts a regressão da L3b com o reset: o admin de uma organização não troca o e-mail do dono de outra
                          (422), e a cadeia troca-de-e-mail + reset não toma a conta
  compose-auth.test.ts    composeAuth: o log mailer fora de produção, o boot recusado em produção sem provedor, o provedor
                          que vence, o cadastro que responde igual a um e-mail novo e a um que já tem conta, os avisos de boot, as falhas de login guardadas no banco (sign_in_attempts), o token do link de reset fora do log de requisição e do span, AUTH_IP_ADDRESS_HEADERS,
                          e o rate limit ligado com NODE_ENV sem valor (rate-limit-unset-process.ts, num processo à parte)
  mail.test.ts            o log mailer fora de produção (log e outbox); em produção, o devMailer e o log mailer lançam
  no-verified-bypass.test.ts nenhum src/** do repositório marca emailVerified à mão, fora da allowlist (seeds)
  auth-options.test.ts    authOptionsFrom: Domain=example.com com AUTH_COOKIE_DOMAIN, cookie host-only sem ele; allowedOriginsFrom e trustedOrigins por origem; WEB_URL e ADMIN_URL obrigatórios; o sign-out pelo admin com NODE_ENV=development
  origin-check-process.ts o processo à parte que esse teste roda (não é um *.test.ts)
  test-auth.ts            createTestAuth(db) (o createAuth com opções fixas, sem ler o .env), createMailedTestAuth(db) (o mesmo com
                          senders que guardam os links) e signedInCookie(app)
  build.test.ts           o build gera o dist/index.js que o start e o Dockerfile rodam
```

| Peça | Papel no Elysia | Conhece Elysia? |
| --- | --- | --- |
| `features/<c>/<c>.routes.ts` | rota, validação; chama um caso de uso já montado | sim |
| `features/<c>/<c>.model.ts` | os schemas do contrato do pacote | não |
| `features/<c>/<c>.refusals.ts` | cada recusa num status e num Problem Details | não |
| `app.ts` | composição: monta os stores, os casos de uso e os entrega às rotas | sim |

Uma feature só é alcançada de fora pelo `index.ts` dela, como no admin e na web: o `bun run lint` recusa um import fundo entre features.

Não há `service.ts`: a lógica são os use-cases do pacote de domínio, no formato `(porta, input)`. Nenhuma feature importa `@tc96/database`, abre transação ou chama `withOrganization`; o use-case abre a transação pela porta, e o store de uma tabela de tenant abre o `withOrganization`. Um caso de uso que combine dois domínios compõe os dois aqui, por injeção: um domínio nunca importa outro (B6).

## Rotas

| Rota | Sucesso | Falhas |
| --- | --- | --- |
| `POST /users` | 201 + `Location`; o usuário entra como membro (`DEFAULT_ROLE`) da organização ativa | 401 sem sessão · 403 sem `user:create` · 409 e-mail em uso · 422 |
| `GET /users?limit&offset` | 200 `{ items, total, hasMore }` dos membros da organização ativa | 401 · 403 (`user:list`) · 422 |
| `GET /users/:id` | 200 | 401 · 403 (`user:read`) · 404 (não existe ou não é membro) · 422 |
| `PATCH /users/:id` | 200: troca só o nome | 401 · 403 (`user:update`) · 404 (não é membro) · 422 (inclusive `{}` e qualquer `email`) |
| `DELETE /users/:id` | 204: tira o membro da organização ativa; o usuário fica | 401 · 403 (`user:delete`) · 404 (não é membro) · 409 (o próprio chamador) · 422 |
| `GET /me` | 200, o usuário da sessão | 401 |
| `GET /tasks?limit&offset` | 200 `{ items, total, hasMore }` das tasks da organização ativa | 401 · 403 (sem organização ativa) · 422 |
| `POST /tasks` | 201 + `Location`: a task da organização ativa, não concluída | 401 · 403 · 422 (título vazio ou acima de 200, campo a mais) |
| `GET /tasks/:id` | 200, a task da organização ativa | 401 · 403 · 404 (de outra organização ou inexistente) · 422 |
| `PATCH /tasks/:id` | 200: troca o título e/ou `completed` | 401 · 403 · 404 (de outra organização ou inexistente) · 422 (inclusive `{}`) |
| `GET /health` | 200 | |
| `GET /openapi` | 200, a página Scalar com a referência da api | |
| `GET /openapi/json` | 200, o documento OpenAPI 3.1 das rotas acima | |
| `/api/auth/*` | as rotas do Better Auth (`sign-up/email`, `sign-in/email`, `sign-out`, `get-session`, ...) | as dele |

Toda falha sai como Problem Details (`application/problem+json`), menos as de `/api/auth/*`, que são do Better Auth. Toda resposta de usuário passa pelo `userResponse`, então só os campos dele saem.

O documento OpenAPI sai dos schemas das próprias rotas e fica ligado em todo ambiente. As rotas do Better Auth (`/api/auth/*`) ficam fora dele: incluí-las pede o plugin `openAPI()` dentro do `createAuth` da família auth. A página Scalar carrega o script de `cdn.jsdelivr.net`.

## Autenticação

O Better Auth vem da família de auth do repositório (`packages/auth/*`): o `index.ts` cria a instância com `createAuth(db, { schema, secret, baseURL, trustedOrigins })` do `@tc96/auth-config`, e o `authPlugin(auth)` do `@tc96/auth-api`, seguindo a [integração do Elysia](https://elysiajs.com/integrations/better-auth), registra o handler e duas macros. Uma rota protegida declara `auth: true` e recebe `user` e `session`, ou responde 401 em Problem Details (`{ type: 'about:blank', title: 'Unauthorized', status: 401 }`, o `unauthorizedProblem()` do pacote). Uma rota que pede uma permissão declara `permission: { resource, action }` (AUTHZ-01): além do 401, responde 403 em Problem Details (`forbiddenProblem(detail)`) quando a sessão não tem organização ativa ou o papel nela não concede a ação. O controle de acesso (`ac`, `roles`, `creatorRole`, `allowUserToCreateOrganization`) é o padrão do `createAuth`, e o `index.ts` não o repete:

```ts
.get('/me', ({ user }) => ..., { auth: true, response: { 200: ..., 401: problemSchema } })
```

- O handler fica só em `/api/auth/*`, não em `.mount(auth.handler)`: sem caminho, o mount toma `/*`, e o 404 das rotas desconhecidas deixaria de ser Problem Details. Com caminho, o mount corta o prefixo e o Better Auth não acha o `basePath`.
- `authOptionsFrom(env)` monta as opções do `createAuth`: `trustedOrigins` com `allowedOriginsFrom(env)`, a mesma lista do CORS (seção "Origens"): `WEB_URL` (a web faz login direto no api) e `ADMIN_URL` (o `signOutFn` do admin repassa ao api o `Origin` do navegador); e `cookieDomain` com `AUTH_COOKIE_DOMAIN`. Cada URL vira só a origem (`new URL(x).origin`): o navegador manda origens exatas, e `http://localhost:4000/` ou `https://example.com/admin` nunca casariam. `AUTH_COOKIE_DOMAIN` é validado como hostname puro (`example.com` ou `.example.com`, sem esquema, porta nem caminho), e `WEB_URL` e `ADMIN_URL` só aceitam `http` ou `https` (`foo:bar` daria a origem `"null"`): o `apiAuthEnv` de `src/auth-options.ts`, espalhado no env depois do `authEnv`.
- O Better Auth pula a checagem de origem dele com `NODE_ENV=test`, então o `test/auth-options.test.ts` roda `test/origin-check-process.ts` num processo à parte, com `NODE_ENV=development` e PGlite: o sign-out com `Origin` do admin responde 200, e com outra origem, 403. A checagem da api (seção "Origens") não lê `NODE_ENV` e é provada no próprio `bun test`.
- **`AUTH_IP_ADDRESS_HEADERS`** (separado por vírgula, opcional): o cabeçalho de onde o Better Auth lê o IP do cliente (`advanced.ipAddress.ipAddressHeaders`), que é a chave do rate limit. Sem um IP, em produção, todos os clientes caem num balde só por caminho: depois de 3 pedidos por minuto de qualquer um, `request-password-reset` e `send-verification-email` respondem 429 para todo mundo (3 a cada 10 s em `sign-in` e `sign-up`). Defina com o cabeçalho que **o proxy confiável na frente do api** escreve (`x-real-ip` no nginx, `cf-connecting-ip` na Cloudflare), e **nunca** com o api exposto direto à internet: aí o cliente escreve o cabeçalho e escolhe o próprio balde. Sem ela, o Better Auth lê um `x-forwarded-for` de um valor só, e o `composeAuth` avisa no boot em produção.
- **O limite por e-mail** vale em todo ambiente, ao lado do rate limit por IP: depois de 5 logins recusados com 401 para um e-mail em 15 minutos, o próximo login desse e-mail responde 429 `TOO_MANY_ATTEMPTS`, de qualquer IP e mesmo com a senha certa. O `composeAuth` passa o `createSignInAttemptStore(db)`, então as falhas ficam na tabela `sign_in_attempts` e valem entre processos e depois de um restart.
- **O rate limit segue o `NODE_ENV` da api**, não a leitura que o Better Auth faz do `process.env`: o `composeAuth` passa `rateLimitEnabled: env.NODE_ENV === 'production'`, e o env da api tem `production` como padrão. Sem isso, um deploy sem `NODE_ENV` rodaria como produção para a api e sem rate limit para o Better Auth. O `Dockerfile` define `ENV NODE_ENV=production` também. Fora de produção o rate limit fica desligado.
- `AUTH_COOKIE_DOMAIN` fica sem valor em desenvolvimento e no compose (tudo em `localhost`, cookie host-only). Em produção, com web, admin e api em subdomínios de um mesmo domínio, é o domínio pai (`example.com`), para o cookie de sessão chegar ao SSR do admin. Veja "Deploying on subdomains" no README do admin. A variável é do api, não do `authEnv` da família: é uma escolha de deploy, e a família já expõe a opção.
- `MOBILE_APP_SCHEME` (opcional) é o esquema do app de celular (`tc96`, sem `://`), num projeto que tem um. Entra em `trustedOrigins` e nunca nas origens do CORS: o app não é um navegador. Sem ele, nenhum esquema é aceito.
- O `user` da macro é o do Better Auth, com id em string. Para devolver um usuário, leia `users` pelo `Number(user.id)`, como o `/me` faz, e o `userResponse` decide o que sai.
- Toda rota de `/users` pede a permissão `user:<ação>` (`list`, `read`, `create`, `update`, `delete`), que `owner` e `admin` têm e `member` não, na organização ativa da sessão. O 401 e o 403 vêm antes da validação (mas depois do parse: um corpo que não é JSON ainda responde 400): quem não pode, não descobre o corpo que a rota aceitaria. O admin chama a api pelo servidor repassando o cookie do visitante. O `test/users.test.ts` fixa a regra: um `admin` passa, um `member` recebe 403, um usuário sem organização recebe 403 até criar uma (`POST /api/auth/organization/create`), da qual vira `owner`, e quem é de outra organização fica fora de alcance (404, fora da lista e do total).
- **Escopo (AUTHZ-01):** `users` é identidade entre tenants, e toda rota de `/users` age só sobre os membros da organização ativa: a macro entrega o `organizationId` e o `@tc96/users` filtra por ele. Um usuário de outra organização responde 404, igual a um que não existe, então a existência não vaza. O `POST` cria o usuário e a linha de `members` numa transação que o controller abre. O `DELETE` tira o membro da organização (apaga só a linha de `members`): o usuário, as contas, as sessões e as outras participações ficam; só um dono tira ou altera um dono (403 `missing-permission` para os outros, a regra do `remove-member` do Better Auth); ele recusa com 409 o próprio chamador (para sair, `POST /api/auth/organization/leave` do Better Auth); o 409 do último dono fica para quem chama `removeMember` direto, porque as duas regras já o guardam pela rota. O `PATCH` e o `DELETE` rodam numa transação que trava as participações que leem, então a regra do dono e a mudança veem os mesmos papéis, e quem saiu da organização no meio recebe 403. O 403 traz `reason` (`no-organization` ou `missing-permission`).
- **Lacuna L3b (AUTHZ-01, a opção do dono: o e-mail sai do PATCH, decidida em 2026-11-15):** o `PATCH` não troca o e-mail; um corpo com `email` responde 422. A identidade é uma só, então um `admin` da organização A que trocasse o e-mail de quem é dono da B, somado à redefinição de senha, tomaria a conta desse dono. Só a própria pessoa troca o próprio e-mail, pelo `changeEmail` do Better Auth, com verificação (ligado pela #71). O que segue aberto: o `PATCH` ainda renomeia, e um nome novo aparece em todas as organizações do usuário; o `409` de e-mail em uso do `POST` conta que o e-mail existe em alguma organização, e o `POST` ainda ocupa um e-mail (achado F3).
- As rotas do módulo levam `/users` no caminho, sem `prefix` no módulo: com prefixo, o `authPlugin` montaria um segundo `/users/api/auth/*`.
- `test/route-inventory.test.ts` percorre as rotas do `createApiApp` e exige 401 em Problem Details sem cookie de todas, menos `ALL /api/auth/*` (só a rota do Better Auth, fixada com método e caminho exatos), `GET /health`, `GET /openapi`, `GET /openapi/json` e o preflight de CORS (`OPTIONS /` e `OPTIONS /*`). Uma rota nova falha nele até declarar `auth: true` ou `permission`, ou entrar na lista com o motivo.

## Origens

Só a web (`WEB_URL`) e o admin (`ADMIN_URL`) falam com a api pelo navegador. As duas variáveis são obrigatórias, e `allowedOriginsFrom(env)` as reduz à origem. O `crossOriginPolicy({ allowedOrigins })` do `@tc96/auth-api` fica no `app.ts` antes de qualquer rota e decide no `onRequest`, antes do roteamento, então toda rota tem a regra sem declarar nada, as do Better Auth e as que vierem depois inclusive:

- **CORS**: um `Origin` da lista recebe `Access-Control-Allow-Origin` com essa origem e `Access-Control-Allow-Credentials: true`, e o preflight dele recebe os métodos e os cabeçalhos que pediu. Qualquer outra origem (outro host, porta ou esquema, ou `null`) não recebe cabeçalho de CORS nenhum, e o navegador esconde a resposta da página. Toda resposta leva `Vary: Origin`.
- **A checagem de `Origin`**: uma requisição que não é leitura (tudo menos `GET`, `HEAD` e `OPTIONS`) com `Origin` fora da lista responde 403 em Problem Details, antes do parse, da sessão e do handler, e não muda nada:

  ```http
  HTTP/1.1 403 Forbidden
  content-type: application/problem+json

  {"type":"about:blank","title":"Forbidden","status":403,"code":"FORBIDDEN_ORIGIN","detail":"Origin not allowed"}
  ```

  O `code` é o campo que o cliente do Better Auth lê, e a web mostra a mensagem em português de origem recusada (`AUTH_ERROR_MESSAGES` do `@tc96/auth-actions`).
- **Sem `Origin`, a requisição passa** (decisão Q10 da #136). Os navegadores mandam `Origin` em toda requisição que não é `GET` nem `HEAD` (`null` quando escondem a origem, e `null` é recusado), então uma mudança sem `Origin` não vem de uma página: vem de um servidor, como as server functions do admin, que chamam a api repassando só o cookie do visitante. O sign-out do admin repassa o `Origin` do navegador, que é o do admin.
- A regra não lê `NODE_ENV`: vale igual em teste, desenvolvimento e produção. O `test/cross-origin.test.ts` roda com `NODE_ENV=test`, onde a checagem do próprio Better Auth fica desligada.

## E-mail (AUTH-03)

O `createAuth` recebe três senders injetados (`sendVerificationEmail`, `sendResetPassword`, `sendInvitationEmail`; o README do `@tc96/auth-config` diz o que cada um recebe e o que liga). A api os compõe pelo `composeAuth(db, env, log, mail?)` de `src/auth-options.ts`, chamado no `src/index.ts`, e o provedor entra só lá, como o quarto argumento:

- **Fora de produção** (`NODE_ENV` `development` ou `test`), o `devMailer` injeta o log mailer: nenhum e-mail sai, e cada link (verificação, reset) e cada convite vão para o log em `info` (`mail (dev, not sent): verification for <email>`, com `to` e `url` no contexto). Abra o link do terminal. Com `MAIL_OUTBOX_FILE`, cada mensagem também vira uma linha JSON nesse arquivo: é por onde o `@tc96/playwright` lê os links.
- **Em produção sem provedor** (`NODE_ENV=production`, o padrão quando a variável falta), a api não sobe: o `devMailer` lança no boot (decisão do dono, 2026-12-06). Sem o sender de verificação, o Better Auth cadastra um e-mail novo na hora e responde 422 a um que já tem conta, o que diz a qualquer um se o e-mail está cadastrado; com ele, o cadastro responde igual nos dois casos (`test/compose-auth.test.ts`). O `docker compose up` roda a api com `NODE_ENV=development`, então usa o log mailer (os links saem em `docker compose logs api`) e não precisa de provedor. O log mailer também lança se for criado com `NODE_ENV=production`, então um link de reset nunca chega ao log de produção (`test/mail.test.ts`). `MAIL_OUTBOX_FILE` é ignorado, com um aviso no boot.
- **Nenhum token em trace ou log de requisição.** O link de reset é `GET /api/auth/reset-password/<token>`, a única rota do Better Auth com segredo no caminho; o nome do span, o `url.path` e a `route` do log de requisição passam pelo `redactPath` do `@tc96/observability` e saem com `/api/auth/reset-password/[redacted]` (`test/compose-auth.test.ts`). No caminho decodificado, tudo depois do segmento secreto vira `/[redacted]`, qualquer que seja o separador, então um link mutilado (`reset-password//<token>`, `reset-password%2F<token>`, `reset-password;x=1/<token>`) também não vaza. O link de verificação leva o token na query, que nenhum span nem log lê.
- Com o sender de verificação, o sign-up não abre sessão e o login responde 403 `EMAIL_NOT_VERIFIED` até o link ser aberto; o link verifica e já entra.

Um provedor de verdade entra no `src/index.ts`, no lugar do `devMailer`, e em nenhum outro arquivo (a chave dele vai no `env.ts`, como as outras). Por exemplo, com o Resend:

```ts
// apps/api/src/index.ts
import { Resend } from 'resend'
import { acceptInvitationUrl, type MailSenders } from './auth-mailer'

const resendSenders = (resend: Resend): MailSenders => {
  const send = async (to: string, subject: string, text: string) => {
    const { error } = await resend.emails.send({ from: 'Produto <no-reply@example.com>', to, subject, text })
    if (error) throw new Error(`email to ${to} failed: ${error.message}`)
  }
  return {
    sendVerificationEmail: ({ user, url }) => send(user.email, 'Confirme seu e-mail', url),
    sendResetPassword: ({ user, url }) => send(user.email, 'Redefina sua senha', url),
    sendInvitationEmail: ({ email, id }) => send(email, 'Você foi convidado', acceptInvitationUrl(env.WEB_URL, String(id))),
  }
}

// Without a key, composeAuth falls back to the log mailer outside production, and refuses to boot in it.
const mail = env.RESEND_API_KEY ? resendSenders(new Resend(env.RESEND_API_KEY)) : undefined
const auth = composeAuth(db, env, logEvent, mail)
```

Os tipos dos senders vêm do `@tc96/auth-config` (`VerificationEmailSender`, `ResetPasswordEmailSender`, `InvitationEmailSender`). O link do convite é a página de aceite da web, `/accept-invitation?id=<id>`, que `acceptInvitationUrl` de `src/auth-mailer.ts` monta.

## Rodando

```bash
cp .env.example .env
bun run dev             # :3001
bun test                # em PGlite, mais o teste do build
bun run build           # dist/index.js, com as dependências dentro
bun run start           # serve dist/
```

O banco (tabelas, migrations, seed) é do `@tc96/database`: `bun run db:migrate` e `bun run db:seed` rodam da raiz. Em deploy, a imagem de migração roda antes da api.
