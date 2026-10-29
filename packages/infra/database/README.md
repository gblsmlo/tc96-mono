# @tc96/database

O banco do tc96: as tabelas, os schemas Zod gerados delas, as migrations, os seeds e o client. É a camada de persistência, sem regra de negócio: os pacotes de `core` constroem os contratos e as regras sobre os schemas daqui, e os apps só abrem a conexão.

## Estrutura

```
drizzle.config.ts       drizzle-kit: schema ./src/schemas, saída ./drizzle
drizzle/                migrations, geradas pelo drizzle-kit; só andam para frente
Dockerfile              imagem de migração: roda db:migrate uma vez por deploy e sai
src/
  schemas/              as tabelas e os schemas Zod gerados pelo drizzle-zod (select, insert, update)
    auth.ts             sessions, accounts, verifications: as tabelas do Better Auth, sem Zod
  clients/postgres.ts   createDb(url) e o tipo Database
  seeds/                dados de desenvolvimento, com drizzle-seed; run.ts é o script db:seed
  testing.ts            PGlite migrado pelas migrations deste pacote
test/
  drift.test.ts         falha se src/schemas mudou sem db:generate
  seed.test.ts          o seed cabe nas tabelas (as regras de negócio e o login são testados no core)
  testing.test.ts       o banco de teste sai das migrations, em snake_case
```

## O que exporta

| Import | Export | O que é |
| --- | --- | --- |
| `@tc96/database` | `createDb(url)` | o client de produção: Bun SQL, todas as tabelas, colunas em snake_case |
| | `Database` | o tipo que as funções de `core` recebem como primeiro argumento |
| `@tc96/database/schemas` | `users`, `userSelectSchema`, `userInsertSchema`, `userUpdateSchema` | as tabelas e o espelho delas em Zod, sem regra de negócio; só `drizzle-orm/pg-core`, `drizzle-zod` e `zod`, porque o bundle do admin chega aqui pelos contratos |
| | `sessions`, `accounts`, `verifications` | as tabelas do Better Auth (`@tc96/auth`). `users` é o usuário dele também, com `email_verified` e `image`. Sem schema Zod: o Better Auth valida as próprias rotas e nenhum contrato lê essas linhas, que guardam tokens e o hash da senha |
| `@tc96/database/seeds` | `seedUsers(db, count?)`, `SEED_PASSWORD` | os dados de desenvolvimento, para o script e para os testes do `core`: cada usuário com a conta `credential` que o sign-up do Better Auth grava, então todos entram com o próprio e-mail e `SEED_PASSWORD` |
| `@tc96/database/testing` | `createTestDb()` | um Postgres em memória (PGlite) com as migrations aplicadas |

Importar o pacote não abre conexão. Quem chama `createDb` é a raiz de composição do app, com a URL do próprio env:

```ts
// apps/api/src/index.ts
const app = createApiApp({ db: createDb(env.DATABASE_URL) })
```

## Como uma tabela muda

1. Mude a tabela em `src/schemas/`.
2. `bun run db:generate` escreve a migration em `drizzle/`. Sem esse passo, `test/drift.test.ts` falha.
3. `bun run db:migrate` aplica no banco local.
4. No `core`, o contrato que precisar do campo novo o escolhe com `.pick()` e, se houver regra, a acrescenta com `.extend()`.

Nunca escreva SQL de rollback à mão. Para desfazer, mude o schema e gere uma migration que reverte. Uma mudança incompatível sai em etapas: adicionar o formato novo, preencher, migrar quem lê, remover o antigo.

## Rodando

```bash
cp .env.example .env    # DATABASE_URL e NODE_ENV=development
bun run db:generate     # drizzle-kit generate
bun run db:migrate      # drizzle-kit migrate, via postgres.js
bun run db:seed         # esvazia as tabelas e grava 20 usuários que entram com a senha tc96-dev-password; recusa NODE_ENV=production
bun test                # 4 testes
```

O drizzle-kit não conecta por Bun SQL, por isso o `postgres` (postgres.js) é dependência de desenvolvimento, só para ele. O drizzle-kit, o driver, o drizzle-seed e o `better-auth` (só o `hashPassword` do seed, o mesmo hash com que o Better Auth confere a senha) são de desenvolvimento: entram na imagem de migração, que instala sem `--production`, e ficam fora da instalação de produção dos apps. O `@electric-sql/pglite` é peer opcional, presente onde os testes rodam.

## Deploy

```bash
docker build -f packages/infra/database/Dockerfile .
```

No compose, o serviço `migrate` roda antes da api, e ela só sobe com `service_completed_successfully`. Num orquestrador, o equivalente é uma tarefa avulsa antes do rollout.
