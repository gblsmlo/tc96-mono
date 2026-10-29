# @tc96/api

Os pacotes de domínio atrás de HTTP. Hoje, o CRUD de usuários. Organizado por feature, como a [boa prática do Elysia](https://elysiajs.com/essential/best-practice.html) recomenda.

## Estrutura

```
src/
  index.ts                raiz de composição: lê o env, abre o banco com createDb do @tc96/database, injeta
  app.ts                  createApiApp({ db }): erros, health, módulos; export type App
  env.ts                  DATABASE_URL e PORT, validados no boot
  modules/
    users/
      index.ts            controller: só as rotas
      service.ts          service: as funções do pacote users
      model.ts            model: os schemas do pacote users, mais o parâmetro de rota
  utils/
    problem/index.ts      Problem Details (RFC 9457)
test/
  users.test.ts           o app inteiro em processo, sobre o createTestDb do @tc96/database, chamado por Eden
  build.test.ts           o build gera o dist/index.js que o start e o Dockerfile rodam
```

| Peça | Papel no Elysia | Conhece Elysia? |
| --- | --- | --- |
| `modules/users/index.ts` | controller: rota, validação, status | sim |
| `modules/users/service.ts` | service: as funções do pacote | não |
| `modules/users/model.ts` | model: os schemas do pacote | não |

O service e o model escrevem pouco ou nada, porque o pacote já tem as funções e os schemas. Um caso de uso que só o api tenha, como combinar dois pacotes, seria escrito no `service.ts`, no formato `(db, input)`.

## Rotas

| Rota | Sucesso | Falhas |
| --- | --- | --- |
| `POST /users` | 201 + `Location` | 409 e-mail em uso · 422 |
| `GET /users?limit&offset` | 200 `{ items, total, hasMore }` | 422 |
| `GET /users/:id` | 200 | 404 · 422 |
| `PATCH /users/:id` | 200 | 404 · 409 · 422 (inclusive `{}`) |
| `DELETE /users/:id` | 204 | 404 · 422 |
| `GET /health` | 200 | |

Toda falha sai como Problem Details (`application/problem+json`). Toda resposta de usuário passa pelo `userResponse`, então só os campos dele saem.

## Rodando

```bash
cp .env.example .env
bun run dev             # :3000
bun test                # em PGlite, mais o teste do build
bun run build           # dist/index.js, com as dependências dentro
bun run start           # serve dist/
```

O banco (tabelas, migrations, seed) é do `@tc96/database`: `bun run db:migrate` e `bun run db:seed` rodam da raiz. Em deploy, a imagem de migração roda antes da api.
