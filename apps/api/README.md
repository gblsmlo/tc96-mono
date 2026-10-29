# @tc96/api

Os pacotes de domínio atrás de HTTP. Hoje, o CRUD de usuários. Organizado por feature, como a [boa prática do Elysia](https://elysiajs.com/essential/best-practice.html) recomenda.

## Estrutura

```
drizzle/                  migrations, geradas das tabelas dos pacotes (bun run db:generate)
drizzle.config.ts         quais tabelas este banco tem
src/
  index.ts                raiz de composição: lê o env, abre o banco, injeta
  app.ts                  createApiApp({ db }): erros, health, módulos; export type App
  env.ts                  DATABASE_URL e PORT, validados no boot
  db/
    client.ts             o schema deste banco e createDb
    migrate.ts            aplica o que está pendente em ./drizzle
  modules/
    users/
      index.ts            controller: só as rotas
      service.ts          service: as funções do pacote users
      model.ts            model: os schemas do pacote users, mais o parâmetro de rota
  utils/
    problem/index.ts      Problem Details (RFC 9457)
test/
  db.ts                   PGlite migrado a partir de ./drizzle
  users.test.ts           o app inteiro em processo, chamado por Eden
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

Toda falha sai como Problem Details (`application/problem+json`). Toda resposta de usuário passa pelo `userResponse`, então só os campos de `publicUserFields` saem.

## Rodando

```bash
cp .env.example .env
bun run db:migrate      # aplica ./drizzle
bun run dev             # :3000
bun run db:generate     # depois de mudar a tabela de um pacote
bun test                # 6 testes, em PGlite
```
